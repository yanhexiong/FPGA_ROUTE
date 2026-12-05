# S2-04 AXI4-Stream 帧缓冲与 Simple AXI DMA 回环

## 实验目的

S2-03 走通了 CPU 通过 HPM0 读写少量控制寄存器的**控制面**。实际 AI 加速器的输入特征图、权重与输出张量需要经 **HP（High Performance）口 + DMA** 在 PS DDR4 与 PL 之间批量搬运。本实验将 S1-02 的同步 FIFO 扩展为带帧边界语义的 AXI4-Stream 模块，再在 FZ5D 上搭建 4 KiB Simple DMA 回环，打通**数据面**：

1. 基于 S1-02 同步 FIFO 扩展支持 `TDATA`、`TKEEP` 与 `TLAST` 的 `axis_frame_fifo`，支持任意正整数深度与双向反压；
2. 在 FZ5D 上配置 `S_AXI_HP0_FPD`（128 位）、`AXI DMA`（Direct Register / Simple 模式）与流式 FIFO 回环，理解低 2 GiB 地址窗与 4 KiB 突发边界；
3. 编写裸机 C 程序，亲自处理 `Xil_DCacheFlushRange` / `Xil_DCacheInvalidateRange` 缓存一致性以及“先配 S2MM、后配 MM2S”的启动顺序。

## 背景知识

### AXI4-Stream 帧边界与反压保持

在 S1-02 的 `valid`/`ready` 基础上，AXI4-Stream 在高吞吐帧传输中额外关注两根边带信号：

- **`TLAST`**：标记一帧（或一个数据包）的最后一拍。对 AXI DMA 的 S2MM（流写内存）通道而言，`TLAST` 决定一次 DMA 接收何时结束并向软件写回接收长度；
- **`TKEEP`**：字节有效掩码，每位对应 `TDATA` 中的一个字节。当一帧字节数不是总线宽度的整数倍时，末拍允许只有部分低位字节 `TKEEP = 1`。

与 S1-02 一样，`axis_frame_fifo` 把 `{tlast, tkeep, tdata}` 当作同一拍的载荷一起存进存储阵列（共 `9 × DATA_BYTES + 1` 位）。下游将 `m_axis_tready` 拉低施加反压时，只要尚未发生输出握手，当前输出的 `m_axis_tvalid`、`m_axis_tdata`、`m_axis_tkeep` 与 `m_axis_tlast` 必须保持完全不变。

此外，为了支持非 2 的幂（如 `DEPTH = 7`）以及最浅缓冲（`DEPTH = 1`）：

- 指针位宽应写为 `DEPTH > 1 ? $clog2(DEPTH) : 1`（避免 `DEPTH = 1` 时 `$clog2(1) == 0` 导致位宽为 0）；
- 指针自增不能靠溢出回绕，应显式判断 `ptr == DEPTH - 1 ? 0 : ptr + 1'b1`。

### Simple DMA 启动顺序、4 KiB 边界与 Cache 维护

1. **为什么必须先启动 S2MM 再启动 MM2S**：在回环链路中，如果先启动 MM2S（发流），FIFO 被写满后若 S2MM 还没准备好或帧长度异常，通路会提前被反压顶死；先向 S2MM 写入目标缓冲区地址与最大接收长度，再启动 MM2S 发送数据，能保证接收侧从第一拍就处于就绪状态。
2. **4 KiB 边界与缓冲区对齐**：AXI 协议规定单次突发不得跨越 4 KiB 边界；将 `tx` / `rx` 声明为 `__attribute__((aligned(4096)))` 并一次只搬运 `4096` 字节，能够确保单次传输完整落在一页之内。
3. **低 2 GiB 地址窗（`HP0_DDR_LOW`）**：FZ5D 装有 8 GiB PS DDR4（低 2 GiB 位于 `0x0000_0000`–`0x7FFF_FFFF`，其余 6 GiB 映射在 32 位以上高地址）。32 位寻址的 AXI DMA 主口默认只映射到 `HP0_DDR_LOW`，因此测试缓冲区必须落在低 2 GiB。
4. **为什么需要手动 Flush 与 Invalidate Cache**：HP 口是非 Cache 一致性端口（Non-Coherent），DMA 直接读写 DDR4 而不会自动通知 Cortex-A53 的 L1/L2 Cache：
   - 启动 DMA 发送前，CPU 刚填好的 `tx` 数据可能还留在 Cache 脏行中，必须先执行 `Xil_DCacheFlushRange` 刷回 DDR4；
   - DMA 接收完成后，CPU 读 `rx` 前可能命中此前残留的旧 Cache 行，必须先执行 `Xil_DCacheInvalidateRange` 作废旧缓存再从 DDR4 读取真实回环数据。

## 已提供的文件

| 文件 | 作用 | 谁来修改 |
|---|---|---|
| `axis_frame_fifo.v` | 参数化 AXI4-Stream 帧缓冲 FIFO 骨架 | 实验者 |
| `tb_axis.sv` | AXI4-Stream 仿真验收 testbench（含 72 帧、54 次部分 `TKEEP`、反压与复位清空） | 不得修改 |
| `main.c` | FZ5D 4 KiB Simple AXI DMA 回环裸机 C 骨架 | 实验者 |
| `Makefile` | `make` 依次验证 `DEPTH = 1, 7, 8`，`make wave` 查看波形 | 不得修改 |

## 题目与规格（`axis_frame_fifo`）

| 参数 / 端口 | 位宽 / 默认值 | 说明 |
|---|---|---|
| `DATA_BYTES` | 默认 `4` | 每拍字节数（`TDATA` 位宽为 `8*DATA_BYTES`） |
| `DEPTH` | 默认 `8` | 缓冲深度，须支持 `1` 及任意非 2 的幂正整数 |
| `aclk`, `aresetn` | 1 | 同步时钟与低电平有效同步复位；复位期间 `s_axis_tready = 0`、`m_axis_tvalid = 0` |
| `s_axis_*` | — | 写入端，满时（`used == DEPTH`）将 `s_axis_tready` 拉低 |
| `m_axis_*` | — | 读出端，采用首字直通（FWFT），非空时立即输出队头 `{tlast, tkeep, tdata}` |

## 实验步骤

**建议先纯写 Verilog 跑完第一步仿真，再进入 Vivado 与 Vitis 做板级工程与测试：** 第一步完全不用打开 Vivado（也不用接板），只用编辑器和 `make` / `make wave`；第二步建 BD、导出 XSA 可继续用 Tcl 批处理（配合 `../../setup/vivado-env.sh`）或打开 Vivado GUI 连线；第三步在 Vitis（或 `xsct`）编 ELF 并上板验证。

### 第一步：实现 `axis_frame_fifo.v` 并通过仿真（纯 Verilog，不开 Vivado）

1. 按规格补全 `axis_frame_fifo.v`，注意复位期间 `s_axis_tready` 应拉低以及 `DEPTH = 1` 时的位宽边界。
2. 运行 `make`，脚本将依次以 `DEPTH = 1, 7, 8` 编译并运行 `tb_axis.sv`，三组均须输出 `PASS AXIS depth=... beats=468 frames=72 partial=54 ...`。
3. 若未通过，运行 `make wave` 查看 `DEPTH = 8` 波形，检查反压期间 `m_axis_*` 是否抖动或 `TKEEP`、`TLAST` 是否与 `TDATA` 错位。

### 第二步：搭建 FZ5D Simple DMA 回环工程

1. 基于 S2-01 模板修改 Zynq UltraScale+ MPSoC 配置：保留 `M_AXI_HPM0_FPD`（32 位，控制 DMA 寄存器），并启用 **`S_AXI_HP0_FPD`**（128 位，用于 DMA 访问 DDR4）。
2. 在 Block Design 中添加 **AXI DMA** IP（`axi_dma`）：
   - 关闭 *Enable Scatter Gather Engine*（仅用 Simple Direct Register Mode）；
   - 地址位宽选 32 位，MM2S / S2MM 流位宽与存储器映射位宽设为 64 位，关闭 DRE（*Allow Unaligned Transfers*）。
3. 连接数据流回环：可将 `M_AXIS_MM2S` 经 **AXI4-Stream Data FIFO**（开启 `TKEEP` 与 `TLAST`）或直接把自写的 `axis_frame_fifo`（配置 `DATA_BYTES = 8`）接回 `S_AXIS_S2MM`。
4. 控制与内存互连：
   - `axi_dma/S_AXI_LITE` 经 SmartConnect 接 `ps/M_AXI_HPM0_FPD`（记下基地址，例如 `0xA0010000`）；
   - `axi_dma/M_AXI_MM2S` 与 `M_AXI_S2MM` 经 SmartConnect 汇入 `ps/S_AXI_HP0_FPD`；
   - 在 Address Editor 中确认两个 DMA 主端均映射到 `HP0_DDR_LOW`（`0x0000_0000`–`0x7FFF_FFFF`）。
5. 完成综合、实现与比特流生成，确认 `WNS ≥ 0 && WHS ≥ 0` 后导出包含 bitstream 的 XSA。

### 第三步：FZ5D 裸机回环测试

1. 在 Vitis 2023.1 中由 XSA 创建 Platform 与应用工程，补全 `main.c` 中的 `TODO 1`–`TODO 5`。
2. 上板运行后，确认串口输出 `PASS FZ5D AXI DMA 3 x 4096 bytes`。
3. 对照实验（加深理解）：试着临时注释掉 `Xil_DCacheFlushRange` 或 `Xil_DCacheInvalidateRange`（或故意先调 MM2S 再调 S2MM），观察串口打印的错误现象，再恢复正确代码。

## 完成标准

- `make` 中 `DEPTH = 1, 7, 8` 三组全部输出 `PASS AXIS ...`。
- Simple DMA 回环工程布线 `WNS ≥ 0 && WHS ≥ 0` 且导出的 XSA 中 DMA 主口映射到 `HP0_DDR_LOW`。
- FZ5D 串口输出 `PASS FZ5D AXI DMA 3 x 4096 bytes`，能解释 S2MM 先于 MM2S 启动及 Cache Flush/Invalidate 的原因。

## 常见错误

- 忘记处理 `DEPTH = 1` 或非 2 的幂深度的回绕逻辑，导致 `make` 在 `DEPTH = 1` 或 `DEPTH = 7` 时失败。
- 未开启 AXI DMA 的 32 位 / `HP0_DDR_LOW` 映射，或链接脚本把大数组分配到高 6 GiB 区域，引发 DMA 地址错误或超时。
- 遗漏 `Xil_DCacheInvalidateRange(rx)`，导致 `rx` 数组读回的仍是上一轮初始化时的 `~tx[i]`。
