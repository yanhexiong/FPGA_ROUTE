# S2-03 自定义 AXI4-Lite 从设备、板上验证与 ILA 抓波形

## 实验目的

PS 通过 `M_AXI_HPM0_FPD` 读写 PL 控制寄存器，是 CPU 控制各类加速器的标准机制。AXI4-Lite 从设备一旦存在握手漏洞导致总线无响应，上板后往往直接挂死 ARM 侧的内存映射访问。本实验通过仿真与 FZ5D 上板两个环节建立完整的控制面闭环：

1. 依据给定的寄存器规格编写自定义 AXI4-Lite 从设备 RTL，并借助覆盖全部边界场景的 testbench 通过仿真；
2. 基于 S2-01 的 FZ5D Vivado 模板将其接入 `M_AXI_HPM0_FPD`，导出 XSA，在 Vitis 中用裸机 C 程序测试字写、单字节写（`WSTRB`）与加法结果；
3. 在 Block Design 中为 `S_AXI` 插入 System ILA，在 FZ5D 板上捕获真实总线握手波形并与仿真波形对照。

## 背景知识

### AXI4-Lite 五通道与握手规则

AXI4-Lite 包含 5 个独立通道：写地址 `AW`、写数据 `W`、写响应 `B`、读地址 `AR` 与读数据 `R`。设计自定义从设备时须严格遵守 Arm IHI 0022 规范的几条关键约定：

1. **写地址与写数据到达次序无关**：主机可能先发 `AW`、先发 `W`，也可能同拍到达；从设备不得假定某一方必然先到，因此需要两个独立的暂存标志（例如 `aw_pending` 与 `w_pending`）。
2. **`B` 通道依赖关系**：只有在 `AW` 与 `W` 两通道都已握手成功后，从设备才允许拉高 `s_axi_bvalid`（参见 Arm IHI 0022 *Channel Handshake Dependencies*）。
3. **反压保持**：`s_axi_bvalid` 或 `s_axi_rvalid` 拉高后，若主端 `ready` 为 `0`，从设备必须保持 `valid`、响应码 `bresp`/`rresp` 与读数据 `rdata` 不变，直到握手成立的时钟上升沿之后再撤销。
4. **`WSTRB` 字节写使能**：32 位小端总线上，`s_axi_wstrb[0]` 对应最低字节 `[7:0]`，`s_axi_wstrb[3]` 对应最高字节 `[31:24]`。A53 执行单字节写 `Xil_Out8` 时，通常只拉高对应偏移的那一位 `WSTRB`。
5. **响应码与非法访问**：合法访问返回 `OKAY`（`2'b00`）；对只读寄存器发起写、对只写寄存器发起读、未按 4 字节对齐（低 2 位非零）或访问保留地址偏移时，返回 `SLVERR`（`2'b10`）。

### Vivado 中的 `X_INTERFACE` 属性

将纯 Verilog 模块通过 *Add Module to Block Design*（或 Tcl `create_bd_cell -type module -reference`）接入 Block Design 时，Vivado 依赖端口上的 `(* X_INTERFACE_INFO ... *)` 与 `(* X_INTERFACE_PARAMETER ... *)` 属性把 20 余根散信号自动聚合为标准的 `S_AXI`（`AXI4LITE`）总线接口，并绑定 `aclk` 与低电平有效复位 `aresetn`。骨架文件中的这些属性请保留原样。

## 寄存器规格

基地址分配为 `0xA0000000`（在 Address Editor 中使用 4 KB 或 64 KB 空间均可），32 位小端格式。仅下表中的 4 字节对齐地址合法，其余所有读写均返回 `SLVERR`（非法读同时输出 `s_axi_rdata = 0`）：

| 偏移 | 名称 | 权限 | 复位值 | 行为说明 |
|---:|---|---|---:|---|
| `0x00` | `ID_VERSION` | RO | `0x465A0201` | 固定硬件标识与版本号 |
| `0x04` | `CTRL` | WO | `0x00000000` | 仅当 `WSTRB[0] == 1` 时生效：`bit[1] = 1` 清零 `done`；`bit[0] = 1` 触发 `RESULT = OPERAND_A + OPERAND_B`（模 2³²）并置 `done = 1`；两位同时为 1 时先清后置，等价于执行本次加法并置 `done = 1` |
| `0x08` | `OPERAND_A` | RW | `0x00000000` | 按 `s_axi_wstrb[3:0]` 逐字节更新 |
| `0x0C` | `OPERAND_B` | RW | `0x00000000` | 按 `s_axi_wstrb[3:0]` 逐字节更新 |
| `0x10` | `RESULT` | RO | `0x00000000` | 最近一次加法结果 |
| `0x14` | `STATUS` | RO | `0x00000000` | `bit[0]` 为粘滞 `done` 标志，高 31 位固定读为 0 |

## 已提供的文件

| 文件 | 作用 | 谁来修改 |
|---|---|---|
| `axil_adder_regs.v` | 含 `X_INTERFACE` 属性与寄存器偏移定义的从设备骨架 | 实验者 |
| `tb_axil.sv` | AXI4-Lite 协议与功能验收 testbench | 不得修改 |
| `main.c` | FZ5D 裸机 MMIO 测试 C 骨架 | 实验者 |
| `Makefile` | `make` 编译并运行仿真，`make wave` 查看波形 | 不得修改 |

## 实验步骤

**建议按“先纯写 Verilog 仿真通过，再做板级构建与上板”的顺序推进，不要同时开着 Vivado 边改边试。** 各步是否需要打开 Vivado 图形界面见下表：

| 阶段 | 完成内容 | 是否开 Vivado 图形界面 | 说明 |
|---|---|---|---|
| **第一步** | 写 `axil_adder_regs.v` 并通过仿真 | **不用**（也不用接板） | 只用编辑器 + 终端 `make`（Icarus Verilog）与 `make wave`（GTKWave）。未打印 `PASS` 前不要进入 Vivado |
| **第二步** | 接入 PS 导出 XSA，跑通 `main.c` | **可用可不用**（无板也能先建工程与编 ELF） | 若已用 S2-01 的 Tcl 模板脚本化，可用 `../../setup/vivado-env.sh vivado -mode batch ...` 批处理出 XSA；习惯图形化连 Block Design 或检查 Address Editor 时可开 Vivado GUI。上板下载可用 Vitis GUI 或 `xsct` |
| **第三步** | 插入 System ILA 板上抓波形 | **插 ILA 可不用；看波形建议开** | 往 BD 里插 `system_ila` 可继续走脚本或 GUI；但配置触发条件并实时看 ILA 波形，在 Vivado Hardware Manager 图形界面里最直观 |

> **省时间提示：** 如果确定最终都要做第三步抓波形，也可以在第二步建 Block Design 时顺手把 `S_AXI` 的 Debug / `system_ila` 一起加上，避免综合布线跑两遍。

### 第一步：RTL 实现与仿真（纯 Verilog，不开 Vivado）

1. 阅读 `axil_adder_regs.v` 注释与上文的「寄存器规格」，补全写通道、读通道与 6 个寄存器逻辑。
2. 运行 `make`，确认仿真通过并打印 `PASS AXI4-Lite AW-first W-first same-cycle WSTRB stalls reset; ...`。
3. 运行 `make wave` 打开 `wave.vcd`，对照波形分别标出：
   - `AW` 先到、`W` 后到场景中 `s_axi_bvalid` 的拉高时刻；
   - `s_axi_bready = 0` 或 `s_axi_rready = 0` 反压期间，通道信号是否保持不变。
4. 进阶（可选）：也可在 Vivado 中例化 **AXI VIP（Master 模式）** 对该模块运行官方协议检查。

### 第二步：接入 FZ5D PS 并运行裸机验证

1. 打开 S2-01 建立的 FZ5D Vivado 2023.1 模板工程，将 `axil_adder_regs.v` 添加进工程并在 Block Design 中右键 *Add Module*（或脚本 `create_bd_cell -type module -reference axil_adder_regs`）。
2. 将 `aclk`、`aresetn` 接入模板时钟与复位，`S_AXI` 经 SmartConnect 连至 `M_AXI_HPM0_FPD`；在 Address Editor 中确认基地址分配为 `0xA0000000`。
3. 完成综合、实现与比特流生成，确认 `WNS ≥ 0 && WHS ≥ 0` 后导出包含 bitstream 的 XSA。
4. 在 Vitis 2023.1 中依据 XSA 创建 Platform 与应用工程，补全 `main.c` 中的 `TODO` 并将模板源文件替换为 `main.c`。
5. 将 FZ5D 设为 JTAG 启动模式（SW1 全 ON），连接 J1 与 J13 串口（115200 8N1），下载比特流与 ELF，确认串口打印 `PASS FZ5D AXI4-Lite adder`。

### 第三步：System ILA 板上抓波形

1. 回到 Block Design，对 `axil_adder_regs` 的 `S_AXI` 接口启用 Debug（或在脚本中例化 `system_ila` 监控 `S_AXI`），重新综合、实现并生成 `.bit`、`.ltx` 与 XSA（务必确认下载到板上的 `.bit` 与 Hardware Manager 加载的 `.ltx` 来自**同一次构建**）。
2. 运行 Vitis 下载并启动程序（或确保 PS 已初始化，使 `pl_clk0` 起振）。
3. 在 Hardware Manager 中打开 ILA，设置触发条件（例如 `AWVALID == 1 && AWREADY == 1` 或 `WVALID == 1 && WREADY == 1`），点击触发后重新运行裸机读写，保存波形截图。
4. 将板上实抓的 ILA 波形与第一步的仿真波形对照，观察二者在握手次序上的一致性，以及真实 ARM 经 SmartConnect 访问时在各次事务之间出现的空闲等待拍（idle cycles）。

## 完成标准

- `make` 输出 `PASS AXI4-Lite ...`。
- FZ5D 串口稳定打印 `PASS FZ5D AXI4-Lite adder`。
- 保留至少一张板上 System ILA 捕获的 AXI4-Lite 写或读握手波形图，并能说明与仿真波形的异同。

## 常见错误

- 在 `aresetn == 0` 期间允许 `s_axi_awready` / `s_axi_wready` / `s_axi_arready` 为高，或在复位前尚未结束的 `AW` 锁存状态复位后未清零。
- 写数据时未按 `s_axi_wstrb` 选通字节，导致 `Xil_Out8` 单字节写意外覆盖同字内的其余 3 个字节。
- 重新生成带有 ILA 的 `.bit` 后忘记同步更新 `.ltx`，导致 Hardware Manager 提示探针不匹配。
