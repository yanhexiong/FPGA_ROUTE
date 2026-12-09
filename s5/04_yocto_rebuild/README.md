# S5-04 工作区说明

- **所属阶段**：S5（嵌入式 Linux 与系统集成）
- **对应题号**：`S5-04`（选做）
- **工作区路径**：`s5/04_yocto_rebuild/`
- **是否需要上板**：**需要 FZ5D 开发板上板**

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 实验目标

选做：在服务器上用锁定的 Yocto / meta-xilinx（或 AMD EDF）层从源码复现构建一次 FZ5D Linux 镜像

## 背景说明

后续需要升级内核、裁剪根文件系统或将自定义驱动打进默认镜像时，需要具备 Yocto 分层构建能力。

## 实施步骤

1. 在至少具备 120 GB 空闲磁盘与 16 GB 内存的 Ubuntu 服务器上检查宿主机 locale 与 Yocto 依赖包。
2. 检出实验室锁定的 meta-xilinx、板级 layer 与 sources.lock，阅读 local.conf、bblayers.conf 与板级 machine/DTS 配方。
3. 运行构建脚本生成整卡镜像与固件包，先在 QEMU virt 中验证启动与 SSH，再烧录到 FZ5D 复测。

## 验收标准

在服务器上无报错复现整卡镜像构建，能说明 machine、layer、recipe 与 sstate-cache 的作用。

## 参考资料

- [Yocto Project System Requirements](https://docs.yoctoproject.org/6.0/ref-manual/system-requirements.html)：宿主机依赖与构建要求
- [AMD PetaLinux to EDF Migration Guide](https://edf.docs.amd.com/en/latest/petalinux-to-edf-migration-guide.html)：了解 PetaLinux 退役后的官方演进路径
