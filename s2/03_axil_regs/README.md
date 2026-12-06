# S2-03 自定义 AXI4-Lite 从设备、板上验证与 ILA 波形调试

## 实验目标

本实验在 PL 端实现一个带 AXI4-Lite 从设备接口的 **32 位加法器寄存器外设**（`axil_adder_regs`），使 ARM 处理器（PS）可以通过读写寄存器控制硬件完成计算：

1. 软件向 `OPERAND_A`（`0x08`）和 `OPERAND_B`（`0x0C`）写入两个 32 位加数；
2. 软件向控制寄存器 `CTRL`（`0x04`）写入 `1`，触发硬件计算 `A + B` 并将结果存入 `RESULT`（`0x10`），同时将状态寄存器 `STATUS`（`0x14`）的完成标志 `done` 置 `1`；
3. 软件读回 `RESULT` 与 `STATUS` 校验计算结果，并可通过向 `CTRL` 写入 `2` 清除 `done` 标志。

AXI4-Lite 是 Zynq 平台上 PS 控制自定义 PL 模块的标准总线协议。实验分三个阶段推进：

1. **RTL 实现与仿真**：补全 `axil_adder_regs.v`，通过覆盖主要握手边界条件的自动仿真测试；
2. **FZ5D 板上验证**：将模块接入 S2-01 的 Vivado 工程并导出 XSA，在 Vitis 中运行裸机 C 程序验证读写、单字节写入（`WSTRB`）及加法功能；
3. **片上波形调试**：为 `S_AXI` 接口添加 System ILA，在 FZ5D 板上抓取真实总线事务波形并与仿真波形对照。

## 目录文件说明

| 文件 | 说明 | 修改要求 |
|---|---|---|
| `axil_adder_regs.v` | 外设 RTL 骨架（已包含端口声明、Vivado 接口属性与寄存器偏移常量） | 实验者补全 |
| `tb_axil.sv` | AXI4-Lite 协议与功能自动验收 testbench | 不得修改 |
| `main.c` | FZ5D 裸机 MMIO 验证 C 程序骨架 | 第二步补全 |
| `Makefile` | `make` 编译并运行仿真，`make wave` 打开波形 | 不得修改 |

## AXI4-Lite 协议要点

AXI4-Lite 将总线操作拆分为 **5 个独立的握手通道**，写事务与读事务可同时进行：

```
  写事务（3 个通道）：
      AW (写地址) ─┐
                   ├──▶ 执行寄存器写入 ──▶ B (写响应：OKAY / SLVERR)
      W  (写数据) ─┘

  读事务（2 个通道）：
      AR (读地址) ──▶ 译码并锁存数据 ──▶ R (读数据 + 读响应)
```

每个通道均采用 **`valid` / `ready` 双向握手**：在 `aclk` 上升沿，当 **`valid == 1` 且 `ready == 1`** 同时成立时，该通道完成一次数据传输（`valid` 由发送端驱动，表示数据有效；`ready` 由接收端驱动，表示准备就绪）。

实现本实验从设备时，需重点遵守以下 5 条规则：

1. **`AW` 与 `W` 到达顺序相互独立**
   主机可能先发 `AW` 后发 `W`、先发 `W` 后发 `AW`，也可能同拍发送。从设备不能假设两者同时到达，须使用两个独立的暂存标志（如 `aw_pending`、`w_pending`）分别记录已握手的地址和数据，**待两者都到达后再执行写入并拉高 `s_axi_bvalid`**。

2. **反压与输出保持**
   当从设备拉高 `s_axi_bvalid` 或 `s_axi_rvalid` 后，若主机尚未就绪（`s_axi_bready == 0` 或 `s_axi_rready == 0`），从设备必须保持 `valid`、响应码（`bresp` / `rresp`）和读数据（`rdata`）不变，直至握手成立的时钟上升沿之后再拉低 `valid`。
   此外，在上一笔写响应未完成握手（`s_axi_bvalid == 1`）期间，不应接收新的 `AW` 或 `W`；在上一笔读响应未完成握手（`s_axi_rvalid == 1`）期间，不应接收新的 `AR`。

3. **字节写选通（`WSTRB`）**
   32 位小端总线上，`s_axi_wstrb[3:0]` 的 4 位分别控制 4 个字节的写入使能：`wstrb[0]` 对应 `[7:0]`，`wstrb[1]` 对应 `[15:8]`，`wstrb[2]` 对应 `[23:16]`，`wstrb[3]` 对应 `[31:24]`。对应位为 `1` 时更新该字节，为 `0` 时保持原值（例如 ARM 调用 `Xil_Out8` 时仅拉高其中 1 位）。
   - **示例**：若 `OPERAND_A` 当前值为 `0x11223344`，主机写入 `0xDEADBEEF` 且 `wstrb = 4'b0101`（仅使能字节 0 与字节 2），更新后 `OPERAND_A` 变为 `0x11AD33EF`。

4. **响应码 `OKAY` 与 `SLVERR`**
   每次读写事务结束时，从设备需通过 2 位响应信号 `s_axi_bresp` / `s_axi_rresp` 返回状态：
   - **`OKAY`（`2'b00`）**：访问合法且已完成。
   - **`SLVERR`（`2'b10`，Slave Error，从设备错误）**：访问非法——包括写只读寄存器、读只写寄存器、地址未按 4 字节对齐（如 `0x09`）或访问未定义的偏移地址（如 `0x3C`）。
   - **注意**：返回 `SLVERR` 时，非法写不得修改任何寄存器，非法读需输出 `s_axi_rdata = 0`；同时**仍必须正常拉高 `s_axi_bvalid` / `s_axi_rvalid` 完成握手**，否则主机侧总线将因等待响应而挂死。

5. **读写并发与读数据锁存**
   读通路与写通路相互独立。主机可能在发起读请求 `AR` 后、取走读数据 `R` 之前，向同一寄存器发起写操作。从设备须在 **`AR` 握手当拍**将对应寄存器的值锁存到 `s_axi_rdata`，确保返回数据不被后续写操作覆盖。

## 模块硬件规格（`axil_adder_regs`）

### 1. 寄存器映射（基地址 `0xA0000000`）

采用 32 位小端格式，在 Vivado Address Editor 中分配 4 KB 或 64 KB 地址空间均可。仅下表中的 6 个 4 字节对齐偏移合法，其余所有地址均返回 `SLVERR`（非法读同时输出 `s_axi_rdata = 0`）：

| 偏移 | 名称 | 权限 | 复位值 | 功能说明 |
|---:|---|---|---:|---|
| `0x00` | `ID_VERSION` | RO | `0x465A0201` | 固定硬件标识与版本号，用于软件确认外设连通 |
| `0x04` | `CTRL` | WO | `0x00000000` | 控制寄存器，仅当 `s_axi_wstrb[0] == 1` 时生效：<br>• `bit[1] = 1`：清除 `done` 标志；<br>• `bit[0] = 1`：计算 `RESULT = OPERAND_A + OPERAND_B`（32 位无符号回绕）并置 `done = 1`；<br>• 两位同时为 `1`：先清除再计算，最终 `done = 1` |
| `0x08` | `OPERAND_A` | RW | `0x00000000` | 32 位加数 A，按 `s_axi_wstrb[3:0]` 逐字节更新 |
| `0x0C` | `OPERAND_B` | RW | `0x00000000` | 32 位加数 B，按 `s_axi_wstrb[3:0]` 逐字节更新 |
| `0x10` | `RESULT` | RO | `0x00000000` | 最近一次加法计算结果 |
| `0x14` | `STATUS` | RO | `0x00000000` | 状态寄存器：`bit[0]` 为粘滞 `done` 标志，高 31 位固定读为 `0` |

### 2. 端口说明

本模块为 AXI4-Lite **从设备（Slave）**，端口方向以本模块视角定义（主机输入为 `input`，本模块输出为 `output`）。

> **实现提示**：骨架代码中，`s_axi_awready`、`s_axi_wready`、`s_axi_arready` 声明为 `output wire`，适合使用组合 `assign` 驱动；`s_axi_bresp`、`s_axi_bvalid`、`s_axi_rdata`、`s_axi_rresp`、`s_axi_rvalid` 声明为 `output reg`，在 `always @(posedge aclk)` 同步块中更新。

#### 时钟与复位

| 端口 | 方向 | 位宽 | 说明 |
|---|---|---|---|
| `aclk` | `input` | 1 | 全局同步时钟，上升沿有效，5 个通道均工作于此时钟域 |
| `aresetn` | `input` | 1 | **低电平有效同步复位**（`0` 复位，`1` 正常工作）。复位期间 5 个握手输出（`awready`、`wready`、`arready`、`bvalid`、`rvalid`）必须全部为 `0`，并清零内部寄存器与 `AW`/`W` 暂存标志 |

#### 写通道（`AW` / `W` / `B`）

| 通道 | 端口 | 方向 | 位宽 | 说明 |
|---|---|---|---|---|
| `AW` | `s_axi_awaddr` | `input` | 16 | 写目标 16 位字节偏移地址，在 `awvalid && awready` 握手时锁存 |
| `AW` | `s_axi_awprot` | `input` | 3 | AXI 写保护/特权属性位，**本实验忽略**，保留端口供 Vivado 识别总线接口 |
| `AW` | `s_axi_awvalid` | `input` | 1 | 主机置 `1` 表示 `s_axi_awaddr` 有效 |
| `AW` | `s_axi_awready` | `output wire` | 1 | 从设备置 `1` 表示可接收写地址；复位中、已暂存一笔 `AW`、或 `s_axi_bvalid == 1` 时必须为 `0` |
| `W` | `s_axi_wdata` | `input` | 32 | 32 位写入数据，在 `wvalid && wready` 握手时锁存 |
| `W` | `s_axi_wstrb` | `input` | 4 | 字节写选通信号，`wstrb[i] == 1` 时写入字节 `[8*i +: 8]`，与 `wdata` 一同锁存 |
| `W` | `s_axi_wvalid` | `input` | 1 | 主机置 `1` 表示 `s_axi_wdata` 与 `s_axi_wstrb` 有效 |
| `W` | `s_axi_wready` | `output wire` | 1 | 从设备置 `1` 表示可接收写数据；复位中、已暂存一笔 `W`、或 `s_axi_bvalid == 1` 时必须为 `0` |
| `B` | `s_axi_bresp` | `output reg` | 2 | 写响应码：`OKAY`（`2'b00`）或 `SLVERR`（`2'b10`），`s_axi_bvalid == 1` 期间保持不变 |
| `B` | `s_axi_bvalid` | `output reg` | 1 | 从设备置 `1` 表示写入完成且 `s_axi_bresp` 有效；须在 `AW` 与 `W` 均握手后拉高，握手后下一拍拉低 |
| `B` | `s_axi_bready` | `input` | 1 | 主机置 `1` 表示接收本次写响应 |

#### 读通道（`AR` / `R`）

| 通道 | 端口 | 方向 | 位宽 | 说明 |
|---|---|---|---|---|
| `AR` | `s_axi_araddr` | `input` | 16 | 读目标 16 位字节偏移地址，在 `arvalid && arready` 握手时采样译码 |
| `AR` | `s_axi_arprot` | `input` | 3 | AXI 读保护/特权属性位，**本实验忽略**，保留端口即可 |
| `AR` | `s_axi_arvalid` | `input` | 1 | 主机置 `1` 表示 `s_axi_araddr` 有效 |
| `AR` | `s_axi_arready` | `output wire` | 1 | 从设备置 `1` 表示可接收读地址；复位中或 `s_axi_rvalid == 1`（上一笔读数据未取走）时必须为 `0` |
| `R` | `s_axi_rdata` | `output reg` | 32 | 返回的 32 位读数据（非法读输出 `0`）；在 `AR` 握手时锁存，`s_axi_rvalid == 1` 期间保持不变 |
| `R` | `s_axi_rresp` | `output reg` | 2 | 读响应码：`OKAY`（`2'b00`）或 `SLVERR`（`2'b10`），`s_axi_rvalid == 1` 期间保持不变 |
| `R` | `s_axi_rvalid` | `output reg` | 1 | 从设备置 `1` 表示 `s_axi_rdata` 与 `s_axi_rresp` 有效；`s_axi_rready == 0` 时保持不变，握手后下一拍拉低 |
| `R` | `s_axi_rready` | `input` | 1 | 主机置 `1` 表示接收本次读数据与读响应 |

## 实验步骤

建议严格按照“**先完成纯 Verilog 仿真验证，再进入 Vivado 上板集成**”的顺序推进：

| 阶段 | 工具与环境 | 是否需要 Vivado GUI | 说明 |
|---|---|---|---|
| **第一步** | 编辑器 + `make` / `make wave` | **不需要**（无需连接开发板） | 仿真打印 `PASS` 前不要进入 Vivado |
| **第二步** | Vivado 2023.1 + Vitis / `xsct` | **可选** | 支持 Tcl 批处理（`../../setup/vivado-env.sh vivado -mode batch ...`），也可使用图形界面连线 |
| **第三步** | Vivado Hardware Manager | **建议使用** | 配置 ILA 触发条件与查看片上波形使用 GUI 最为直观 |

> **效率提示**：若计划连续完成第三步，可在第二步搭建 Block Design 时一并为 `S_AXI` 接口启用 Debug / 添加 `system_ila`，避免重复运行综合与实现。

### 第一步：RTL 实现与仿真验证

1. 依据上方硬件规格，补全 `axil_adder_regs.v` 中的写通道、读通道及 6 个寄存器逻辑。
2. 运行 `make`，确认仿真通过并输出：
   `PASS AXI4-Lite AW-first W-first same-cycle WSTRB stalls reset; ...`
3. 运行 `make wave` 打开 `wave.vcd`，对照波形核查：
   - `AW` 先到达、`W` 延迟到达时，`s_axi_bvalid` 是否在两者均完成握手后才拉高；
   - `s_axi_bready == 0` 或 `s_axi_rready == 0` 反压期间，`valid`、响应码及读数据是否保持稳定。
4. （可选进阶）在 Vivado 中例化官方 **AXI VIP（Master 模式）** 对该模块进行额外协议检查。

### 第二步：FZ5D 板上集成与裸机测试

> **关于 `X_INTERFACE` 属性注释**：`axil_adder_regs.v` 端口上方已预置 `(* X_INTERFACE_INFO ... *)` 与 `(* X_INTERFACE_PARAMETER ... *)` 属性。Vivado 将纯 Verilog 模块加入 Block Design 时，依靠这些属性将 20 余根独立信号自动聚合为标准 `S_AXI`（`AXI4LITE`）总线接口并关联 `aclk`、`aresetn`。**请勿删除或修改这些属性。**

1. 打开 S2-01 建立的 FZ5D Vivado 2023.1 工程，将 `axil_adder_regs.v` 加入源文件，并在 Block Design 中右键选择 *Add Module*（或执行脚本命令 `create_bd_cell -type module -reference axil_adder_regs`）。
2. 将 `aclk`、`aresetn` 接入工程时钟与复位，将 `S_AXI` 经 SmartConnect 连接至 PS 的 `M_AXI_HPM0_FPD`；在 Address Editor 中确认基地址分配为 `0xA0000000`。
3. 运行综合、实现并生成比特流，确认时序满足 `WNS ≥ 0 && WHS ≥ 0` 后导出包含 bitstream 的 XSA 文件。
4. 在 Vitis 2023.1 中基于 XSA 创建 Platform 与应用工程，补全 `main.c` 中的 3 处 `TODO` 并替换模板主源文件。
5. 将 FZ5D 拨码开关 **SW1 全部拨至 ON**（JTAG 启动模式），连接 **J1（JTAG）** 与 **J13（UART，115200 8N1）**，下载比特流与 ELF 程序，确认串口输出：`PASS FZ5D AXI4-Lite adder`。

### 第三步：System ILA 板上波形抓取

> **关于 System ILA（及其与仿真、VIO 的区别）**：
> **System ILA（Integrated Logic Analyzer）** 是集成到 PL 内部的片上逻辑分析仪 IP。它利用片内 BRAM 作为采样缓冲，在真实工作时钟下逐拍记录信号波形，触发条件满足时冻结采样窗口并通过 JTAG（J1）回传至 Vivado Hardware Manager。
> - **与普通 ILA 的区别**：普通 ILA 需逐根绑定信号；System ILA 可直接挂载整条 `S_AXI` 接口（`SLOT_0_AXI`），自动按 `AW`/`W`/`B`/`AR`/`R` 通道解析事务。
> - **与 S1-05 VIO 的区别**：VIO 仅用于低速交互控制与状态读取，无法捕获单拍瞬态跳变；System ILA 按全速时钟逐拍采样，适用于定位板上真实握手死锁与时序异常。
> - **与电脑仿真的区别**：仿真可观测任意周期的全局信号；System ILA 抓取的是包含 ARM 与 SmartConnect 真实延迟的硬件现场波形，但采样深度受片内缓存限制（例如 1,024 拍），且 `.bit` 与探针文件 `.ltx` 必须来自**同一次构建**。

1. 回到 Block Design，对 `axil_adder_regs` 的 `S_AXI` 接口启用 Debug（或在脚本中例化 `system_ila` 监控 `S_AXI`），重新编译生成 `.bit`、`.ltx` 与 XSA。
2. 下载新的比特流并运行 ELF（确保 PS 初始化完成且 `pl_clk0` 已起振）。
3. 在 Vivado Hardware Manager 中打开 ILA 界面，设置触发条件（如 `AWVALID == 1 && AWREADY == 1` 或 `WVALID == 1 && WREADY == 1`），开启触发等待后重新运行裸机程序，捕获并保存波形截图。
4. 将板上抓取的波形与第一步仿真波形对比，观察握手次序的一致性，以及 ARM 经 SmartConnect 访问时事务间的空闲等待周期（idle cycles）。

## 验收标准

- `make` 仿真输出 `PASS AXI4-Lite ...`。
- FZ5D 串口稳定打印 `PASS FZ5D AXI4-Lite adder`。
- 保留至少一张板上 System ILA 捕获的 AXI4-Lite 写或读握手波形图，并能说明其与仿真波形的异同。

## 常见问题与注意事项

- **复位期间未拉低握手信号或未清零暂存标志**：`aresetn == 0` 期间 5 个 `valid`/`ready` 输出必须全为 `0`；带未完成事务中途复位时，必须清零 `aw_pending`/`w_pending`。
- **未按 `s_axi_wstrb` 执行字节写**：直接整字覆盖会导致 `Xil_Out8` 单字节写破坏同字内的其余 3 个字节。
- **非法访问未返回响应**：返回 `SLVERR` 时仍需拉高 `s_axi_bvalid`/`s_axi_rvalid` 完成握手，否则上板后 ARM 总线访问会挂死。
- **`.bit` 与 `.ltx` 版本不一致**：重新生成包含 ILA 的比特流后需同步更新 `.ltx`，否则 Hardware Manager 会提示探针不匹配。
