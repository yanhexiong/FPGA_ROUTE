# S5-02a / S5-02b 工作区说明

- **所属阶段**：S5（嵌入式 Linux 与系统集成）
- **对应题号**：`S5-02a`、`S5-02b`
- **工作区路径**：`s5/02_uio_and_overlay/`
- **是否需要上板**：**需要 FZ5D 开发板上板**

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 包含任务

### S5-02a [需上板]：静态 PL + 设备树 UIO：在 Linux 下映射 S2 的自定义 AXI-Lite 寄存器，通过用户态 C/Python 程序完成读写验证

先用静态比特流配合设备树 generic-uio 跑通控制面，把设备树节点写法、地址映射和用户态 mmap 单独练熟，再引入动态加载。

**实施步骤：**

1. 在设备树的 amba_pl 节点下为 S2 AXI-Lite IP 添加节点（compatible = "generic-uio"，reg 与 S2 基地址 0xA0000000 / 0x1000 一致），用 dtc 编译并反编译校验语法。
2. 加载包含 S2 AXI-Lite 比特流的启动包，进系统后检查 /sys/class/uio/uio*/name 与映射范围。
3. 编写用户态测试程序（C 或 Python mmap 打开 /dev/uio0），依次读 ID、写入多组操作数并读回 RESULT 校验，同时对比它与临时诊断工具 devmem 的差异。

**验收标准：** 用户态 UIO 程序稳定读出正确 ID 且多组加法校验通过，能讲清设备树 reg 属性与 Vivado Address Editor 的对应关系。

**参考资料：**

- [Linux Kernel Docs：The Userspace I/O HOWTO](https://docs.kernel.org/driver-api/uio-howto.html)：UIO 设备树配置与 mmap 编程规范
- [Devicetree Specification（第 2 章）](https://www.devicetree.org/specifications/)：设备树语法、reg、compatible 与 phandle

### S5-02b [需上板]：运行时动态加载：用 Device Tree Overlay（.dtbo）与 fpgautil 在不重启 Linux 的前提下加载与切换比特流

系统镜像配好一次后，后续修改 RTL/HLS 只需把新比特流经网口拷到板上，一条 fpgautil 命令即可热切换硬件，大幅提高 S6–S9 的迭代效率。

**实施步骤：**

1. 确认基础设备树已启用 fpga_full（FPGA Region）且编译时保留符号（-@），并用 bootgen -process_bitstream bin 将 .bit 转为 .bit.bin。
2. 编写包含 firmware-name 与目标 PL 节点的 .dts overlay，用 dtc -@ -I dts -O dtb 编译为 .dtbo，将 .bit.bin 与 .dtbo 拷贝至 /lib/firmware。
3. 在板上执行 fpgautil -b <bit.bin> -o <overlay.dtbo> 加载比特流与设备节点，复跑任务 3 的 UIO 测试程序确认生效。
4. 关闭所有占用 /dev/uio* 的进程后执行 fpgautil -R 卸载 overlay，确认设备节点移除（注意卸载 overlay 后 PL 本身仍保持上一次配置）。

**验收标准：** 在不重启系统的情况下完成加载比特流 → UIO 读写通过 → 卸载 overlay 全流程，留存命令与 dmesg 记录。

**参考资料：**

- [Linux Kernel Docs：DeviceTree Overlay Notes](https://docs.kernel.org/devicetree/overlay-notes.html)：Overlay 节点结构与加载卸载规则
- [Linux Kernel Docs：FPGA Region](https://docs.kernel.org/driver-api/fpga/fpga-region.html)：内核 FPGA Manager 与 firmware 加载机制
