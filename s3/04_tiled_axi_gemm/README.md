# S3-04a / S3-04b 工作区说明

- **所属阶段**：S3（HLS 高层次综合）
- **对应题号**：`S3-04a`、`S3-04b`
- **工作区路径**：`s3/04_tiled_axi_gemm/`
- **是否需要上板**：部分需要（`S3-04b` **需 FZ5D 上板**；`S3-04a` 仅需电脑）

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 包含任务

### S3-04a [仅电脑]：为 INT8 GEMM 加入 128-bit m_axi 接口、跨 K-tile 片上累加与尾块支持，扫描 tile 大小并验证 AXI Burst

实际模型的矩阵尺寸通常大于片上存储，需要从 DDR 分块搬入计算。本任务把纯算子升级为可直接挂载到 PS DDR 总线的完整硬件 IP。

**实施步骤：**

1. 将接口改为 128-bit 宽 m_axi（A、B、C 分设独立 bundle 减少通道竞争），维度参数（M, N, K）与基地址走 s_axilite，采用 -flow_target vivado 与 ap_ctrl_hs。
2. 实现三重分块：输出块 C 留在片上缓冲，遍历全部 K-tile 累加完毕后再写回 DDR，并兼容不能被 tile 整除的尾块（如 35×27×47 与 1×1×1 用例）。
3. 分别以 tile = 16、32、64 在 256×256×256 上运行 csim、csynth 与 cosim，检查日志中 A/B/C 三个 bundle 是否都推断出 AXI Burst，记录 tile 大小与延迟、BRAM 的关系。
4. 选定合适配置（如 tile = 32）执行 export_design -format ip_catalog 导出 Vivado IP。

**验收标准：** 256³ 与非整除尾块用例均通过 cosim；三个 128-bit bundle 均成功推断 burst；整理出 tile 16/32/64 对比表并成功导出 IP。

**参考资料：**

- [AMD UG1399（2023.1）：AXI Burst Transfers](https://docs.amd.com/r/2023.1-English/ug1399-vitis-hls/AXI-Burst-Transfers)：编写可自动推断长突发访问的代码规范
- [AMD UG1399（2023.1）：Automatically Verifying the RTL（Cosim）](https://docs.amd.com/r/2023.1-English/ug1399-vitis-hls/Automatically-Verifying-the-RTL)：C/RTL 联合仿真与波形核对

### S3-04b [需上板]：将分块 GEMM IP 接入 FZ5D PS（HPM0 + HP0），运行裸机程序验证 Cache 维护流程，并对照 CPU 墙钟与 PL 周期数

在扩展稀疏之前，先让稠密分块 GEMM 在 FZ5D 板上跑通。这一步可以直观体会 Cache 一致性维护与不同计时口径之间的差别。

**实施步骤：**

1. 在 S2 的 FZ5D 模板中加入导出的分块 GEMM IP：s_axilite 接 M_AXI_HPM0_FPD，m_axi 接 S_AXI_HP0_FPD（同时可挂一个自由运行的 PL 周期计数器），完成布线确认 WNS/WHS ≥ 0 后导出 XSA。
2. 编写 Vitis 裸机测试程序（或通过无界面 XSCT + AArch64 GCC 构建 ELF），在 DDR 低 2 GiB 分配对齐的 A、B、C 缓冲区。
3. 规范维护 Cache 所有权：CPU 写入 A、B 后先执行 Xil_DCacheFlushRange；启动 IP 并带超时等待 ap_done；读取结果前对 C 执行 Xil_DCacheInvalidateRange，再与 CPU 整数参考逐项比对。
4. 分别用 XTime 记录 CPU 端墙钟（含启动与轮询）以及 PL 计数器记录硬件周期，换算为微秒后与 HLS cosim 报告的延迟对照，分析差距来源（DDR 访问延迟、总线仲裁与 AXI-Lite 轮询）。

**验收标准：** FZ5D 板上 256×256 与尾块用例结果逐项一致；整理出 HLS 预估拍数、PL 实测拍数与 CPU 墙钟的三口径对照说明。

**参考资料：**

- [AMD Cache Coherency Wiki（ZynqMP）](https://xilinx-wiki.atlassian.net/wiki/spaces/A/pages/18842098)：HP 口非一致场景下 Flush/Invalidate 的标准做法
