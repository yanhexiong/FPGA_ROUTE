# S5-01a / S5-01b 工作区说明

- **所属阶段**：S5（嵌入式 Linux 与系统集成）
- **对应题号**：`S5-01a`、`S5-01b`
- **工作区路径**：`s5/01_boot_and_image/`
- **是否需要上板**：部分需要（`S5-01a` **需 FZ5D 上板**；`S5-01b` 仅需电脑）

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 包含任务

### S5-01a [需上板]：用实验室锁定的 FZ5D Yocto 镜像制作 TF 启动卡，从 J4（SD1）上电启动 Linux 并完成串口检查与网口 SSH 登录

先拿到一个版本锁定、能通过 SSH 登录的 64 位 Linux 系统，避免把前期时间耗在冗长的镜像编译排错上。

**实施步骤：**

1. 获取实验室锁定的 FZ5D Linux 镜像包并先校验 SHA-256，解压后写入 TF 卡（确认目标设备号，避免误写宿主机磁盘）。
2. 将 TF 卡插入 FZ5D 的 J4 卡槽，把 SW1 拨至 SD1 模式（OFF、ON、OFF、ON），接好 J13 调试串口与千兆网线。
3. 上电查看串口输出：确认 Bootmode 为 SD_MODE1、识别出 8 GiB DRAM、内核正常启动并挂载 TF 卡 ext4 分区。
4. 登录后检查 uname -a、free -h（核对可用内存与 CMA）与 ip addr，再从宿主机测试 SSH 登录与 scp 文件传输。

**验收标准：** FZ5D 从 SD1 冷启动进入 Linux，串口无严重 PM/IPI 报错，宿主机可稳定 SSH 登录。

**参考资料：**

- [Bootlin 嵌入式 Linux 公开讲义](https://bootlin.com/training/embedded-linux/)：启动链、交叉编译与设备树入门资料
- [AMD UG1085：Platform Management and Boot](https://docs.amd.com/r/en-US/ug1085-zynq-ultrascale-trm/Platform-Management-and-Boot)：ZynqMP 启动模式与各阶段固件职责

### S5-01b [仅电脑]：对照 FZ5D 实机启动日志，画一张启动链示意图，标清 BOOT.BIN、FIT、设备树与 PL 比特流分别在哪一步加载

把启动链画清楚后，后面遇到系统起不来或新外设在 /dev 下找不到时，能迅速定位该查 FSBL、U-Boot 还是内核设备树。

**实施步骤：**

1. 保存任务 1 从上电到 login 提示符的完整串口日志，逐段标出 FSBL、PMUFW、TF-A、U-Boot、Linux 内核与用户空间的边界。
2. 画出启动流程图，并在图中分别标出“静态比特流在 BOOT.BIN/U-Boot 加载”与“动态比特流在 Linux 用户态经 fpgautil 加载”两条路径。
3. 整理一份排查速查表：无串口输出查 SW1/DDR/FSBL；停在 U-Boot 查 BOOT.BIN/FIT 路径；内核报 -13 查 PMUFW/TF-A 配对；外设缺失查 DTB。

**验收标准：** 完成一张附带串口关键字对照的 FZ5D 启动链图与常见启动故障速查表。

**参考资料：**

- [AMD UG1283：Zynq UltraScale+ MPSoC Boot and Configuration](https://docs.amd.com/r/2024.1-English/ug1283-bootgen-user-guide/Zynq-UltraScale-MPSoC-Boot-and-Configuration)：BOOT.BIN 结构与 Bootgen 打包规范
- [U-Boot FIT Image Howto](https://docs.u-boot.org/en/latest/usage/fit/howto.html)：理解内核与 DTB 打包进 FIT 的方式
