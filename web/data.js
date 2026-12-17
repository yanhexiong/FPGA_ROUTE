// 路线内容数据。hours 是按零基础估算的该阶段投入小时数。
// domain: "sim" = 基础阶段（以仿真与建模为主，穿插 FZ5D 上板实验），"board" = 部署阶段（模型上板运行）。
// task.board = true 表示该任务必须上板；task.kind = "read" | "analysis" 用于区分阅读与建模任务。
// task.opt = true 表示选做进阶任务，不计入主线进度。
// layers: 该阶段在 AI 系统栈中的层次，第一个是主要层次。
// task.frag = true 表示能拆成 1 小时左右的小段完成，适合碎片时间。

window.ROUTE = {
  repo: "https://github.com/yanhexiong/FPGA_ROUTE",
  stages: [
    {
      id: "s0",
      short: "全景认知",
      title: "全景认知与路线选型",
      hours: 20,
      domain: "sim",
      layers: ["概览"],
      goal: "搞清楚“把模型放到 FPGA 上”有哪几条技术路线，各自适合哪个阶段。",
      why: "FPGA 部署 AI 的三条路线差别很大。先想清楚组合方式，后面就不会在工具链上反复试错。",
      concepts: [
        "FPGA 的定位：可重构的空间计算。优势是低延迟、低功耗、位宽可定制、对稀疏友好；劣势是开发周期长，主频通常在 200–400 MHz。",
        "路线 A 厂商 AI 栈：AMD Vitis AI + DPU。DPU 是现成的加速器 IP，编译模型就能跑。上手快，但内部是黑盒，自定义的稀疏格式基本用不上，且严格绑定特定工具链与内核版本。",
        "路线 B 开源编译框架：hls4ml、FINN。把量化模型自动生成为数据流硬件，适合小模型和学习原理。",
        "路线 C 自研加速器：用 HLS 或 RTL 写计算阵列。只有这条路能完整吃到稀疏和低比特的收益，是研究的主战场，也最难。",
        "建议组合：A 做性能基线、理解完整系统；B 用来学习和快速验证；C 是最终要掌握的能力。"
      ],
      tasks: [
        { code: "S0-01", t: "读 Sze 等《Efficient Processing of Deep Neural Networks》第 1–2 章，或看作者公开的教程幻灯片前两份（Overview、Popular DNNs）", frag: true, board: false, kind: "read" },
        { code: "S0-02", t: "浏览 Vitis AI、FINN、hls4ml 的文档首页和示例，每个用三句话写下它适合做什么", frag: true, board: false, kind: "read" },
        { code: "S0-03", t: "问一下量化同学的进度和打算用的格式。路线不等他，前期按最常见的 INT8 自己量化", frag: true, board: false, kind: "read" },
        { code: "S0-04", t: "和导师确认目标档位（会用工具链部署 / 自研加速器到 CNN / 一直做到 LLM），并确认实验室 EdgeBoard FZ5D 的借用与上板方式", frag: true, board: false, kind: "read" }
      ],
      deliverable: "一页纸：三条路线的对比，加上你打算采用的组合。",
      aiSave: 0,
      harness: {
        self: ["定下三条路线怎么组合，和导师对齐目标档位"],
        ai: ["把 Vitis AI、FINN、hls4ml 的文档首页整理成对比表初稿，你对照原文核对"],
        skip: ["把三套工具都装一遍试试手感"]
      },
      resources: [
        { name: "Efficient Processing of Deep Neural Networks（Sze, Chen, Yang, Emer, 2020）", url: "https://doi.org/10.1007/978-3-031-01766-7", note: "DNN 硬件加速的标准教材，可以试试学校图书馆的 SpringerLink" },
        { name: "作者的教程页：书的节选和分章幻灯片", url: "http://eyeriss.mit.edu/tutorial.html", note: "作者公开，Overview 和 Popular DNNs 两份覆盖书的第 1–2 章" },
        { name: "Sze et al., Efficient Processing of DNNs: A Tutorial and Survey, Proc. IEEE 2017", url: "https://arxiv.org/abs/1703.09039", note: "书的前身，免费" },
        { name: "MIT 6.5930 Hardware Architecture for Deep Learning", url: "https://csg.csail.mit.edu/6.5930/", note: "本学期讲义在 MIT Canvas 上，需要 MIT 账号，没有账号就看上面作者公开的幻灯片" },
        { name: "Vitis AI 文档", url: "https://xilinx.github.io/Vitis-AI/", note: "看支持的板卡和模型即可" }
      ],
      pitfalls: [
        "一上来就找“一键把 LLM 部署到 FPGA”的教程。没有通用方案，LLM 是这条路线的最后一站。"
      ],
      questions: [
        "最终产出偏论文研究（重路线 C），还是偏工程落地（重路线 A）？",
        "实验室的 EdgeBoard FZ5D 放在哪台机器旁、能否远程通过串口与网口访问？"
      ]
    },
    {
      id: "s1",
      short: "数电与 Verilog",
      title: "数字电路回炉 + Verilog",
      hours: 70,
      domain: "sim",
      layers: ["硬件"],
      goal: "能用 Verilog 写出组合电路、时序电路和状态机，跑仿真并看懂波形，并在 FZ5D 上走通第一个上板实验。",
      why: "后面即使主要写 HLS，调试、读综合报告、写接口胶水逻辑也离不开 RTL 思维。这一阶段要建立的直觉是：硬件是同时工作的电路，不是逐行执行的程序。",
      concepts: [
        "组合逻辑与时序逻辑：触发器、寄存器、时钟、复位。",
        "阻塞赋值与非阻塞赋值：写错是新手最常见的仿真/综合不一致来源。",
        "有限状态机：控制逻辑的标准写法。",
        "时序：建立/保持时间、关键路径、最高频率，以及用流水线提高频率。",
        "定点数：补码、Q 格式、乘加器（MAC）与累加位宽。",
        "握手协议：valid/ready，后面 AXI-Stream 的基础。"
      ],
      tasks: [
        { code: "S1-00", t: "刷 HDLBits 到 Sequential Logic 章节结束（约 120 题）", frag: true, board: false, how: { why: "网页上做题、自动判对错，不用装任何软件，用来熟悉 Verilog 语法和组合、时序电路的基本写法。", steps: ["在 hdlbits.01xz.net 注册，按左侧目录从 Getting Started 一直做到 Circuits → Sequential Logic 结束：锁存器与触发器、计数器、移位寄存器、状态机。", "每题先自己写，提交后看 Simulation 里的波形对比，不对就找第一处 mismatch 的时刻。", "卡住超过 20 分钟再看讨论区或问 AI。问它“我哪里错了”，不要直接要答案。", "把踩过的坑记进本阶段笔记：阻塞和非阻塞赋值、always @(*) 漏写分支生成锁存器、状态机的写法。"], done: "Sequential Logic 下的题目基本全部打勾，状态机的几道大题可以先留着。" } },
        { code: "S1-01", t: "装好仿真工具（Icarus Verilog + GTKWave），跑通第一个 testbench：读懂配套目录 s1/01_first_tb 里现成的计数器测试，再自己加一项检查", frag: true, board: false, how: { why: "硬件出了错很难在板上查原因，每个电路都要先在电脑上仿真。testbench 就是硬件的测试代码，相当于 pytest：产生时钟、给输入、和参考答案比对、导出波形。配套目录里给了一个完整的示例，你读懂它，再自己加一项检查。", steps: ["安装：sudo apt install iverilog gtkwave，运行 iverilog -V 能看到版本号。", "进入配套目录运行 make，终端打印 PASS。", "运行 make wave，在 GTKWave 里把 clk、rst、q 加进波形窗口，找到复位结束、15 回到 0、使能关闭这三个时刻。", "故意把计数器的 +1 改成 +2，看 testbench 怎么报错，再改回来。", "自己加一项检查：计数到一半时复位一拍，确认 q 回到 0，参考答案 golden 也跟着清零。", "运行 make check 检验这项检查。make check 会自动把被测电路依次换成 3 个版本，用你的同一份 testbench 各跑一遍：正确的计数器应当 PASS，两个变异体（M1 复位优先级低于使能、M2 复位只生效一次）应当 FAIL。"], done: "make 打印 PASS；能说清 testbench 里六段代码各做什么；make check 的 3 项全部通过。", lab: "s1/01_first_tb" } },
        { code: "S1-02", t: "实现带 valid/ready 握手的同步 FIFO，并完成仿真验证", frag: true, board: false, how: { why: "在数据结构中，先进先出缓冲器（FIFO）即队列；硬件 FIFO 由存储阵列与读、写两个指针构成，读写可在同一时钟上升沿同时发生，空满时通过 valid/ready 施加反压（backpressure）。FIFO 是 AI 加速器中最常用的基础模块，S2 的 AXI4-Stream Data FIFO、S3 的 hls::stream 以及 S5 中 DMA 与计算单元之间的缓冲均以此为基础。", steps: ["阅读配套目录 README 的「背景知识」：FIFO 的硬件实现、valid/ready 握手协议、空满判定与读出时序模式。", "完成 README 中的「逐周期时序分析练习」，核对周期 6（FIFO 已满且下游读出时上游仍不能写入）。", "画出电路结构图，从计数器法与扩展指针法中选定一种空满判定方法。", "实现 sync_fifo.v（接口已定，不得修改 tb_sync_fifo.v）。", "运行 make。若未通过，从第一条 FAIL 所示时刻开始分析波形。", "通过后回答 README 中的「思考题」，再对照阅读 ZipCPU 的 FIFO 教程。"], done: "「逐周期时序分析练习」全部正确；make 输出 PASS（含 3000 周期随机读写）；能画出结构图并回答思考题。", refs: [{ name: "ZipCPU：Building a basic FIFO", url: "https://zipcpu.com/blog/2017/07/29/fifo.html", note: "同步 FIFO 的逐步实现与常见错误，建议完成后对照阅读" }, { name: "Arm：AMBA AXI4-Stream Protocol Specification（IHI 0051）", url: "https://developer.arm.com/documentation/ihi0051/latest", note: "valid/ready 握手规则原文" }, { name: "Cummings：Simulation and Synthesis Techniques for Asynchronous FIFO Design（SNUG 2002）", url: "http://www.sunburst-design.com/papers/CummingsSNUG2002SJ_FIFO1.pdf", note: "扩展指针法出处；跨时钟域异步 FIFO 部分留待 S2 阅读" }, { name: "AMD：FIFO Generator Product Guide（PG057）", url: "https://docs.amd.com/r/en-US/pg057-fifo-generator", note: "Vivado FIFO IP 的标准模式与首字直通模式时序图" }], lab: "s1/02_fifo" } },
        { code: "S1-03", t: "实现 INT8 乘加单元（32 位累加器），以 Python 生成的随机数据验证", frag: true, board: false, how: { why: "神经网络的卷积、全连接与注意力归根结底都是乘加 acc += a × b。Verilog 默认将信号视为无符号数，须以 signed 显式声明，且表达式中只要有一个操作数无符号，整个表达式就会按无符号计算。本任务同时引入贯穿后续实验的方法：Python 算 golden，硬件仿真逐周期比对。", steps: ["阅读配套目录 README 的「背景知识」：补码、符号扩展、Verilog 有符号运算四条规则。", "阅读「题目」的端口表与五级优先级更新规则，核对「示例时序」每一行。", "按代码框架实现 mac.v：时序逻辑写在 always @(posedge clk) 中，一律使用非阻塞赋值，中间乘积变量声明为 signed。", "运行 make（先由 Python 生成 2000 周期测试向量再仿真比对）。", "通过后故意删掉中间变量的 signed 声明观察符号错误表现，再恢复。"], done: "make 输出 PASS；能回答 8 位补码乘积为何 16 位即可表示、32 位累加器能否容纳 ResNet 单层累加。", refs: [{ name: "HDLBits：Vector concatenation / Replication", url: "https://hdlbits.01xz.net/wiki/Vector3", note: "拼接与复制运算符；对有符号数拼接会使其变为无符号数" }, { name: "Harris & Harris《数字设计和计算机体系结构》第 1.4、5.2 节", note: "补码与算术电路" }], lab: "s1/03_mac" } },
        { code: "S1-05", t: "安装 Vivado 2023.1，完成第一个上板实验：在 EdgeBoard FZ5D 上建立 PS 最小系统并运行 Vitis 裸机程序（串口输出、驱动 MIO43 RUN 灯），再把流水灯下载到 PL 经 VIO 观察", board: true, how: { why: "Zynq UltraScale+ MPSoC 在同一芯片内集成处理系统（PS）与可编程逻辑（PL）。即便 PL 为空，PS 仍须在 Vivado 中完成 DDR 参数与 MIO 引脚配置并导出硬件描述文件（XSA）。FZ5D 的 PL 侧没有用户 LED 与按键，唯一可由程序控制的指示灯是 PS 侧接在 MIO43 上的 RUN 灯（D46），因此先用 xgpiops 点亮 RUN 灯，再把 PL 流水灯接入芯片内部的 VIO 调试核观察（信号不出外部引脚，无需 .xdc）。", steps: ["按配套仓库 setup/vivado.md 安装 Vivado 2023.1（产品必须勾选 Vitis Unified Software Platform，仅选 Vivado 会缺少 Vitis IDE）；器件只保留 Zynq UltraScale+ MPSoC。", "运行 setup/vivado_check.tcl，确认 Vivado 版本、XCZU5EV 器件库与许可正常，输出 CHECK PASSED。", "阅读 s1/05_led_board README 的「背景知识」：PS/PL 分工、XSA 与 .xdc、从 RTL 到比特流、VIO 原理、两级同步器与 xgpiops 五步流程。", "仿真：实现 led_flow.v（$clog2(DIV) 计数器、独热码循环左移、pause 两级同步），运行 make 输出 PASS。", "依据 FZ5D 硬件资料与 MYIR 手册第 3.1 节，在 Vivado 2023.1 中为 xczu5ev-sfvc784-1-i 建工程并配置 PS：I/O 电压、UART0（MIO26..27）、GPIO 0/1 MIO、pl_clk0 与 8 GB DDR4；生成比特流并导出 XSA。", "将 SW1 拨至 JTAG 模式（全 ON），连接 J1（JTAG）与 J13（串口），在 Vitis 中运行 hello_world，串口（115200 8N1）输出 Hello World。", "补全 ps_led.c 中三处 TODO，驱动 RUN 灯（MIO43，对应双色灯 D46，勿看旁边常亮的 D3）以 1 Hz 闪烁并每 0.5 s 打印计数。", "将 led_flow 与 VIO 加入 Block Design（DIV 设为 100000000），重新生成比特流并导出 XSA；在 Vitis 中勾选 Program FPGA 启动程序（使 pl_clk0 起振），在 Hardware Manager 中加载 .ltx 经 VIO 观察并控制流水灯。"], done: "vivado_check.tcl 输出 CHECK PASSED；make 输出 PASS；FZ5D 串口输出正常、D46 闪烁、VIO 控制 led 正常且 WNS 为正；能说清 PS/PL 分工、XSA 内容及 FZ5D 流水灯为何不需要 .xdc。", refs: [{ name: "Vivado 安装指南（setup/vivado.md）", url: "https://github.com/yanhexiong/FPGA_ROUTE/blob/main/setup/vivado.md", note: "Windows / Ubuntu 安装步骤、JTAG 驱动与验证" }, { name: "AMD UG1085：Zynq UltraScale+ TRM", url: "https://docs.amd.com/r/en-US/ug1085-zynq-ultrascale-trm", note: "PS 结构、MIO/EMIO 分组与启动模式" }, { name: "AMD PG159：VIO LogiCORE IP Product Guide", url: "https://docs.amd.com/r/en-US/pg159-vio", note: "VIO 探针配置与刷新周期" }], lab: "s1/05_led_board" } },
        { code: "S1-04", t: "进阶：实现 4×4 脉动阵列矩阵乘，并以 cocotb（以 Python 编写 testbench）验证", board: false, how: { why: "脉动阵列让每个数据只在阵列边界读取一次，随后每周期经寄存器传递给相邻单元：边界带宽仅需 2N，阵列内部却能每周期完成 N² 次乘加，且局部互连让主频不随规模大幅塌陷。本任务实现 4×4 输出驻留脉动阵列，并引入 cocotb 直接以 NumPy 的 A @ B 作为参考模型。", steps: ["阅读配套目录 README 的「背景知识」：脉动阵列原理、输入错位（skew）、2×2 数值推演、generate/二维连线语法与 cocotb 简介。", "手算验证 A 为 4×4 单位矩阵时前 3 个周期 PE(0,0)、PE(0,1)、PE(1,1) 的输入。", "实现 pe.v，对照示例时序核对复位与清零优先级。", "实现 systolic4x4.v：用二维 wire 数组连接 16 个通过两层 genvar 例化的 PE。", "安装 cocotb 与 NumPy，运行 make（覆盖单位矩阵、20 组随机矩阵、连续两次矩阵乘、clear 优先级）。", "未通过时先看 AssertionError，再以 make WAVES=1 打开波形检查 a_h、b_v 是否每周期向右、向下移动一格。", "阅读 test_systolic.py 中的 matmul 函数，理解错位输入生成方式并回答思考题。"], done: "make 输出 TESTS=4 PASS=4 FAIL=0；能画出 4×4 数据流图，并推导出 N×N 阵列完成一次矩阵乘法的周期数（3N−2 拍）与 MAC 利用率。", lab: "s1/04_systolic_cocotb" } }
      ],
      deliverable: "4×4 脉动阵列 GEMM 的 RTL 和自动比对的 testbench，能对着波形讲清楚数据怎么流动；以及在 FZ5D 上跑通第一个 PS+PL 裸机实验。",
      aiSave: 5,
      harness: {
        self: ["FIFO、MAC、脉动阵列的 RTL 从零自己写", "看波形定位 bug，自己找到原因"],
        ai: ["装 Icarus / Verilator / cocotb 的环境脚本和 Makefile", "Python 随机激励和自动比对脚本", "你写完 RTL 后让它 review：锁存器、阻塞赋值、复位遗漏"],
        skip: ["指定范围以外继续刷 HDLBits", "手动截图波形贴进报告"]
      },
      resources: [
        { name: "HDLBits", url: "https://hdlbits.01xz.net", note: "在线刷题，即时判题，最适合零基础" },
        { name: "HDLBits 中文版电子书", url: "https://github.com/OpenIC-SIG/HDLBits-Chinese-gitbook", zh: true, note: "HDLBits 题目的中文翻译，和原站对照着刷" },
        { name: "Harris & Harris《数字设计和计算机体系结构》第 1–5 章", zh: true, note: "补数电基础，用中文版即可" },
        { name: "一生一芯（只做前期内容）", url: "https://ysyx.oscc.cc", zh: true, note: "做前期的 Linux、C、数字电路和 Verilator 部分；后面的处理器设计和流片与本路线关系不大" },
        { name: "cocotb", url: "https://www.cocotb.org", note: "用 Python 写 testbench，适合有 AI 背景的人" },
        { name: "Nandland", url: "https://nandland.com", note: "FPGA 入门讲解清楚" }
      ],
      pitfalls: [
        "把 Verilog 当 C 写：for 循环会被展开成一堆硬件，而不是循环执行。",
        "只看仿真打印的结果，不看波形。",
        "忽略复位和时钟，仿真能过、上板出错。"
      ],
      questions: [
        "工具版本与使用环境：Vivado、Vitis、Vitis HLS 统一采用 2023.1，XCZU5EV 在免费版（Vivado ML Standard Edition）支持范围内。官方支持 Ubuntu 22.04（24.04 不在支持列表中）；若使用 Windows，S5 及以后建议准备 Ubuntu 服务器或虚拟机环境。"
      ]
    },

    // ==================== S2 ====================
    {
      id: "s2",
      short: "FPGA 与 AXI",
      title: "FPGA 架构、Vivado 流程与 AXI 总线",
      hours: 68,
      domain: "sim",
      layers: ["硬件"],
      goal: "了解 FZ5D 的芯片资源与时序约束，建立可复用的 Vivado 脚本模板，并跑通 AXI-Lite 控制面与 AXI-Stream / DMA 数据面。",
      why: "S1 写的是独立模块，从 S2 起要把它们放进完整的 Zynq UltraScale+ MPSoC 系统里。先把 PS 模板、时序报告阅读、AXI-Lite 寄存器控制和 DMA 搬运四件事弄明白，后面 S3 用 m_axi、S5 写 Linux 驱动才会顺畅。",
      reading: [
        { level: "必读", name: "MYIR《MYS-ZU5EV FPGA 指导手册》与《硬件说明文档》", url: "https://dev.myir.cn/upload/files/product/20230915/16947731614461175.pdf", zh: true, scope: "《FPGA 指导手册》§3.1；《硬件说明文档》§3.2、§4.2", focus: "结合 FZ5D 原理图核对 8 GB PS DDR4、33.333 MHz 时钟、UART0（MIO26/27）与 SD1 启动引脚配置。" },
        { level: "必读", name: "Crockett 等《The Zynq Book》", url: "https://www.zynqbook.com/", scope: "第 2、3、19 章（PS/PL 架构、AXI 互连与片上调试）", focus: "基于 Zynq-7000 但概念通用，用于建立 PS 与 PL 协同、MMIO 寄存器控制和中断交互的整体认知。" },
        { level: "必读", name: "AMD UG1037《Vivado Design Suite AXI Reference Guide》", url: "https://docs.amd.com/v/u/en-US/ug1037-vivado-axi-reference-guide", scope: "第 1–2 章（AXI4、AXI4-Lite、AXI4-Stream 概览与突发规则）", focus: "弄清三种 AXI 协议的适用场景、通道构成以及 4 KiB 突发边界限制。" },
        { level: "必读", name: "Arm IHI 0022（AMBA AXI）与 IHI 0051（AMBA AXI4-Stream）", url: "https://developer.arm.com/documentation/ihi0022/latest", scope: "AXI4-Lite 通道握手依赖规则；AXI4-Stream TKEEP/TLAST 规范", focus: "写自定义 AXI-Lite 与 AXIS 帧缓冲 RTL 前核对 AW/W 到达次序、B/R 反压保持及包尾信号定义。" },
        { level: "按需查阅", name: "AMD UG1085《Zynq UltraScale+ TRM》与 PG201", url: "https://docs.amd.com/r/en-US/ug1085-zynq-ultrascale-trm/Choosing-a-Programmable-Logic-Interface", scope: "UG1085 第 35 章（PS–PL AXI Interfaces）；PG201 时钟与接口配置", focus: "查阅 HPM、HP、HPC 端口特性、低 2 GiB 与高 6 GiB 地址窗口，以及 DDR PHY/控制器时钟关系。" },
        { level: "按需查阅", name: "AMD UG906 & UG903（Vivado 时序分析与约束指南）", url: "https://docs.amd.com/r/2023.1-English/ug906-vivado-design-analysis/Report-Timing-Summary", scope: "UG906 Report Timing Summary；UG903 时钟约束与 OOC 章节", focus: "学习解读 WNS/WHS、逻辑级数与未约束路径，理解为何 OOC 频点不能直接等同于整板频点。" },
        { level: "按需查阅", name: "AMD PG021（AXI DMA）、PG267（AXI VIP）与 UG908（ILA）", url: "https://docs.amd.com/r/en-US/pg021_axi_dma/Direct-Register-Mode-Simple-DMA", scope: "PG021 Direct Register Mode；PG267 主端验证；UG908 触发捕获", focus: "分别对应本阶段的 VIP 协议仿真、System ILA 抓波形与 4 KiB Simple DMA 回环实验。" }
      ],
      concepts: [
        "LUT、FF、CLB：通用逻辑资源，承担控制状态机、地址生成与小位宽算术。",
        "DSP48E2：硬核乘加单元（FZ5D 共 1,248 个），基本决定密集乘加的算力上限。",
        "BRAM / URAM：FZ5D 片上共 144 块 RAMB36 与 64 块 URAM288（约 2.88 MiB），决定单次分块能缓存多少权重与激活。",
        "静态时序收敛：布局布线后 WNS ≥ 0 且 WHS ≥ 0，理解建立/保持时间与关键路径逻辑级数。",
        "Zynq PS–PL 互连：HPM 控制面与 HP/HPC 数据面的地址映射、位宽、时钟复位与 Cache 维护。",
        "AXI4 / AXI4-Lite / AXI4-Stream 与 Simple DMA：五通道握手顺序、反压保持、4 KiB 突发边界与 S2MM/MM2S 启动顺序。"
      ],
      tasks: [
        {
          id: "platform",
          code: "S2-01",
          t: "建立可复用的 FZ5D Vivado 2023.1 脚本模板（区分最小控制版与 Linux-ready 外设版），在空目录一键重建并导出含比特流的 XSA",
          board: false,
          how: {
            why: "S1-05 的最小 PS 系统关闭了 HPM 主接口，无法挂接 PL 加速器。本任务将 FZ5D 经实机验证的 PS 配置（8 GiB DDR4、A53 1,200 MHz、UART0 MIO26/27、MIO43 RUN 灯、SD1 等）整理为脚本模板，分为 minimal（最小裸机控制面）和 linux（启用完整外设供 S5 复用）两档，后续实验直接从此起步。",
            steps: [
              "对照 FZ5D 原理图与 MYIR 手册第 3 章，核对 PS 侧 8 GiB DDR4（64 位、2400P、row 17 / col 10 / BG 1 / bank 2）、33.333 MHz 输入时钟、UART0（MIO26..27）与 SD1 启动配置。这一步需要人工逐项确认，不直接依赖 AI 生成。",
              "在模板 Block Design 中打开 M_AXI_HPM0_FPD，配置 pl_clk0（如 100 MHz 或 250 MHz）及配套的 Processor System Reset。",
              "使用 write_bd_tcl 与工程重建脚本把模板脚本化，确保在全新空目录中用一条命令即可完成重建、综合实现并导出包含 bitstream 的 XSA。",
              "在空目录中再完整构建一次最小版，比对两次 XSA 内部比特流配置负载的 SHA-256 与 WNS/WHS 是否一致，并记录 minimal 与 linux 两版模板的外设清单差异。"
            ],
            done: "空目录一条命令能稳定重建 FZ5D 工程并导出含比特流的 XSA；两次最小版构建的比特流配置负载一致、WNS/WHS 为正；笔记中记录清楚两版 PS 配置差异。",
            refs: [
              { name: "AMD UG994：Exporting a Block Design to a Tcl Script", url: "https://docs.amd.com/r/2023.1-English/ug994-vivado-ip-subsystems/Exporting-a-Block-Design-to-a-Tcl-Script-in-the-IDE", note: "区分脚本化工程模式与非工程模式" },
              { name: "AMD PG201：Zynq UltraScale+ MPSoC Processing System", url: "https://docs.amd.com/r/en-US/pg201-zynq-ultrascale-plus-processing-system", note: "PS 时钟、HPM/HP 接口与 DDR 参数说明" },
              { name: "FZ5D 参考模板（zynqmp-vivado-templates/fz5_template）", url: "https://github.com/yanhexiong/zynqmp-vivado-templates/tree/main/fz5_template", note: "可对照核对 FZ5D 的 PS 配置、地址段与裸机诊断代码" }
            ],
            lab: "s2/01_platform"
          }
        },
        {
          id: "ooc",
          code: "S2-02",
          t: "将 S1 脉动阵列参数化（parameter N），在 FZ5D（xczu5ev-sfvc784-1-i）上以非工程 OOC 模式扫描规模与频率，记录 DSP 触顶拐点与时序报告",
          frag: true,
          board: false,
          how: {
            why: "在确保 S1-04 仿真通过的基础上，将其扩展为可配置的 N×N 阵列，通过非工程 OOC 扫描观察 FZ5D 上 DSP 何时用满、资源何时溢出到 LUT，以及频率随规模的变化。",
            steps: [
              "把 S1-04 的 4×4 脉动阵列改写为支持 parameter N 的版本，先用 Icarus Verilog 跑通多组 N（如 N = 2, 4, 8）的随机矩阵功能仿真。",
              "编写 Vivado 非工程 OOC 脚本（synth_design -mode out_of_context -part xczu5ev-sfvc784-1-i），设置 250 MHz 时钟约束（create_clock -period 4.0 -name clk [get_ports clk]）。",
              "批量扫描 N = 4, 8, 12, 16, 24, 32, 36（批处理脚本和报告解析可交给 AI），导出 Report Utilization、Report Timing Summary 与 Report Route Status。",
              "对 N = 32 再尝试收紧时钟周期（如 300/400/500 MHz），比较“由 WNS 粗估的频率”与“实际布线后 WNS ≥ 0 确认的频率”的差别，并记录 N = 36 时 1,296 个 PE 超出 1,248 DSP 上限后的逻辑溢出情况。"
            ],
            done: "整理出 FZ5D 的 N–资源–时序汇总表与曲线图（涵盖 LUT、FF、DSP、WNS、WHS 与实际确认频点），能解释为何 32×32 适合作为后续主力阵列规模，以及为何 OOC 频点不能直接等同于整板频点。",
            refs: [
              { name: "AMD UG906：Report Timing Summary", url: "https://docs.amd.com/r/2023.1-English/ug906-vivado-design-analysis/Report-Timing-Summary", note: "解读 WNS、WHS、逻辑级数与未约束端点" },
              { name: "AMD UG903：Vivado Using Constraints", url: "https://docs.amd.com/r/2023.1-English/ug903-vivado-using-constraints", note: "OOC 时钟约束与基本 XDC 写法" }
            ],
            lab: "s2/02_array_ooc"
          }
        },
        {
          id: "axil-sim",
          code: "S2-03a",
          t: "实现 AXI4-Lite 32 位加法器寄存器外设（axil_adder_regs.v），并通过协议与功能仿真验证",
          board: false,
          how: {
            why: "AXI4-Lite 是 Zynq 平台上 ARM 处理器（PS）读写自定义 PL 寄存器的标准控制总线。本实验实现一个带 6 个寄存器的 32 位加法器外设，使软件可通过写入操作数与控制位触发硬件计算并读回结果。由于总线握手缺陷或非法访问未返回响应在上板后会直接导致 ARM 总线挂死，必须先在仿真阶段完整验证五通道协议，再进入 Vivado 集成。",
            steps: [
              "阅读配套目录 README，掌握 5 个独立通道（写：AW/W/B，读：AR/R）的 valid/ready 握手规则、AW 与 W 到达顺序独立、B/R 反压保持、WSTRB 字节写选通、SLVERR（2'b10）响应及 AR 握手拍锁存读数据等要求。",
              "对照硬件规格表核对 6 个 4 字节对齐寄存器：ID_VERSION（0x00，RO，0x465A0201）、CTRL（0x04，WO，wstrb[0] 门控启动计算或清除 done）、OPERAND_A/B（0x08/0x0C，RW，支持按字节更新）、RESULT（0x10，RO）与 STATUS（0x14，RO，bit[0] 为 done）；其余偏移或违权访问均须返回 SLVERR 且仍完成握手。",
              "补全骨架文件 axil_adder_regs.v 中的写通道、读通道与寄存器逻辑（不得修改 tb_axil.sv 及预置的 X_INTERFACE 属性注释），确保复位期间（aresetn == 0）5 个握手输出全为 0。",
              "运行 make 执行自动仿真测试，覆盖 AW 先于 W、W 先于 AW、同拍到达、BREADY/RREADY 反压、WSTRB 部分写、SLVERR 非法访问、读写并发及中途复位；通过后运行 make wave 核查握手与反压波形（进阶可在 Vivado 中挂接 AXI VIP Master 做补充校验）。"
            ],
            done: "make 仿真输出 PASS AXI4-Lite ... 且无协议违例；能对照 wave.vcd 波形说明 AW/W 顺序独立时的 bvalid 拉高时机、反压期间信号保持行为，以及 WSTRB 与 SLVERR 的处理方式。",
            refs: [
              { name: "Arm IHI 0022：AMBA AXI and ACE Protocol Specification", url: "https://developer.arm.com/documentation/ihi0022/latest", note: "AXI4-Lite 通道握手与依赖关系规范" },
              { name: "AMD PG267：AXI Verification IP（AXI VIP）", url: "https://docs.amd.com/r/en-US/pg267-axi-vip/IP-Facts", note: "在 Vivado 中用 AXI VIP 生成主端激励并检查协议" },
              { name: "AMD UG1037：Vivado Design Suite AXI Reference Guide", url: "https://docs.amd.com/v/u/en-US/ug1037-vivado-axi-reference-guide", note: "AXI 协议在 Vivado 中的实用说明" }
            ],
            lab: "s2/03_axil_regs"
          }
        },
        {
          id: "axil-board",
          code: "S2-03b",
          t: "将 axil_adder_regs 接入 FZ5D PS 并导出 XSA，通过 Vitis 裸机 C 程序验证寄存器读写、单字节写入与加法功能",
          board: true,
          how: {
            why: "这一步将自定义硬件模块接入 ARM 处理器地址空间，走通“PS 通过内存映射寄存器（MMIO）配置参数、触发计算并读回结果”的完整链路。后续 S3 的 HLS 加速器与 S6–S9 的自研加速器都将沿用相同的控制面交互方式。",
            steps: [
              "打开 S2-01 建立的 FZ5D Vivado 2023.1 工程，将通过仿真的 axil_adder_regs.v 加入源文件，在 Block Design 中通过 Add Module 实例化（预置的 X_INTERFACE 属性会自动将端口聚合为标准 S_AXI 总线接口）。",
              "将 aclk、aresetn 接入工程时钟与复位，将 S_AXI 经 SmartConnect 连接至 PS 的 M_AXI_HPM0_FPD，在 Address Editor 中确认基地址分配为 0xA0000000（4 KB 或 64 KB 空间均可）；若计划连续完成下一步，可在此处一并为 S_AXI 启用 Debug / 添加 system_ila。",
              "运行综合、实现与比特流生成，确认时序满足 WNS ≥ 0 且 WHS ≥ 0 后导出包含 bitstream 的 XSA。",
              "在 Vitis 2023.1（或 XSCT 命令行）中基于 XSA 创建 Platform 与裸机应用工程，补全配套 main.c 中的 3 处 TODO，依次验证读取 ID_VERSION、写入多组操作数触发加法（含 32 位无符号回绕）以及用 Xil_Out8 测试 WSTRB 单字节写入。",
              "将 FZ5D 拨码开关 SW1 全部拨至 ON（JTAG 模式），连接 J1（JTAG）与 J13（UART，115200 8N1），下载比特流与 ELF 程序，确认串口输出 PASS FZ5D AXI4-Lite adder。"
            ],
            done: "布线后 WNS ≥ 0 且 WHS ≥ 0；FZ5D 串口稳定打印 PASS FZ5D AXI4-Lite adder；能理清 Address Editor 基地址 → XSA → xparameters.h → Xil_In32/Xil_Out32/Xil_Out8 的映射链路。",
            refs: [
              { name: "AMD UG1400（2023.1）：Creating a Platform Project from XSA", url: "https://docs.amd.com/r/2023.1-English/ug1400-vitis-embedded/Creating-a-Platform-Project-from-XSA", note: "Vitis 2023.1 平台创建与裸机应用构建" }
            ],
            lab: "s2/03_axil_regs"
          }
        },
        {
          id: "ila",
          code: "S2-03c",
          t: "在 FZ5D 板上用 System ILA 抓取真实 AXI4-Lite 读写波形，并与仿真波形对照",
          board: true,
          how: {
            why: "串口输出只能反映最终软件结果，难以定位总线死锁或时序异常。System ILA 是集成在 PL 内部的片上逻辑分析仪，利用片内 BRAM 按真实时钟逐拍采样并通过 JTAG 回传；与 S1-05 仅用于低速交互的 VIO 不同，System ILA 可直接挂接整条 S_AXI 接口，自动按 AW/W/B/AR/R 五个通道解析板上真实事务波形。",
            steps: [
              "若上一步尚未加入调试核，回到 Block Design 对 axil_adder_regs 的 S_AXI 接口启用 Debug（或在脚本中例化 system_ila 监控 S_AXI），重新编译生成配套的 .bit、.ltx 与 XSA。",
              "确认下载到板上的 .bit 与 Hardware Manager 加载的 .ltx 来自同一次构建，避免探针定义不匹配；先下载比特流并运行一次程序，确保 PS 初始化完成且 pl_clk0 已起振。",
              "在 Vivado Hardware Manager 中打开 ILA 界面，设置触发条件（例如 AWVALID == 1 && AWREADY == 1 或 WVALID == 1 && WREADY == 1），开启触发等待后再重新运行裸机程序发起总线访问。",
              "保存捕获到的板上波形截图，与 S2-03a 的仿真波形对比，核查地址、数据、WSTRB 与 B/R 响应的握手次序，并观察 ARM 经 SmartConnect 访问时事务间的真实空闲等待周期（idle cycles）。"
            ],
            done: "保留至少一张板上 System ILA 捕获的 AXI4-Lite 写或读握手波形图，能结合波形说明板上实测与仿真在握手次序上的一致性，以及在总线空闲等待周期上的差异。",
            refs: [
              { name: "AMD UG908（2023.1）：Viewing Trigger and Capture Status", url: "https://docs.amd.com/r/2023.1-English/ug908-vivado-programming-debugging/Viewing-Trigger-and-Capture-Status", note: "System ILA 插入、触发条件设置与波形捕获" }
            ],
            lab: "s2/03_axil_regs"
          }
        },
        {
          id: "axis-dma",
          code: "S2-04",
          t: "实现 AXI4-Stream 帧缓冲 FIFO 并通过仿真，再在 FZ5D 上完成 4 KiB Simple AXI DMA 回环验证",
          board: true,
          how: {
            why: "S2-03 打通了经 HPM0 读写寄存器的控制面，本任务经 HP0 + AXI DMA 打通批量张量传输的数据面。AXI DMA 作为协议桥接，通过独立的 MM2S（内存→流）与 S2MM（流→内存）引擎在带地址的 AXI4-MM 与无地址的 AXI4-Stream 之间转换，与 PL 端流式模块（axis_frame_fifo）在同一时钟下三引擎并行流水，为 S3 写 m_axi 与 S5 写 Linux DMA 驱动打下基础。",
            steps: [
              "补全 s2/04_axis_dma/axis_frame_fifo.v：将 {tlast, tkeep, tdata} 整体打包入队，采用 FWFT（首字直通）与组合 assign 驱动输出端口，正确处理 DEPTH = 1 与非 2 的幂深度的指针回绕；运行 make 验证 DEPTH = 1, 7, 8 三组均输出 PASS AXIS（覆盖 72 帧、54 次部分 TKEEP、双向反压、同拍读写与复位清空）。",
              "搭建 FZ5D Simple DMA 回环 BD：若基于 fz5_template（fz5_system.bd）增量改造，将 dma 的 Address Width 调整为 32 位并在 Address Editor 中对 /dma/Data_MM2S 与 /dma/Data_S2MM 排除 HP0_DDR_HIGH（避免 [BD 41-1740]），仅保留 HP0_DDR_LOW（0x0000_0000，2G）；若从最小模板新建，按 README 路径 B 启用 S_AXI_HP0_FPD（128 位）并接入 AXI DMA（关闭 SG 与 DRE、MM/Stream 均为 64 位）。",
              "将自写的 axis_frame_fifo 加入 BD 并设 DATA_BYTES = 8（匹配 64 位流宽度）替换官方 stream_fifo，连接 dma/M_AXIS_MM2S → axis_frame_fifo/s_axis 与 axis_frame_fifo/m_axis → dma/S_AXIS_S2MM（亦可先用官方 AXI4-Stream Data FIFO 对照验证）；按 F6 验证通过后生成比特流，确认 WNS ≥ 0 && WHS ≥ 0 并导出含 bitstream 的 XSA。",
              "在 Vitis 中导入 XSA 并补全 main.c（TODO 1–TODO 5）：初始化 XAxiDma 并确认非 SG 模式、校验 4 KiB 对齐的 tx/rx 落在低 2 GiB（< 0x80000000）、执行 Xil_DCacheFlushRange 后按“先 S2MM 接收、后 MM2S 发送”启动传输，轮询完成后校验 S2MM_LENGTH == 4096 并执行 Xil_DCacheInvalidateRange(rx) 逐字比对。"
            ],
            done: "make 中 DEPTH = 1, 7, 8 三组全部输出 PASS AXIS；DMA 回环工程布线 WNS ≥ 0 && WHS ≥ 0 且 DMA 主口映射至 HP0_DDR_LOW；FZ5D 串口输出 PASS FZ5D AXI DMA 3 x 4096 bytes，能清楚说明 MM2S/S2MM 并行流水、先配 S2MM 以及 Cache Flush/Invalidate 的原因。",
            refs: [
              { name: "AMD PG021：AXI DMA Direct Register Mode（Simple DMA）", url: "https://docs.amd.com/r/en-US/pg021_axi_dma/Direct-Register-Mode-Simple-DMA", note: "Simple DMA 寄存器编程顺序与 4 KiB 边界限制" },
              { name: "AMD PG085：AXI4-Stream Infrastructure IP Suite", url: "https://docs.amd.com/r/en-US/pg085-axi4stream-infrastructure/Overview-of-Features", note: "AXIS Data FIFO 与流式互联说明" },
              { name: "Arm IHI 0051：AMBA AXI4-Stream Specification", url: "https://developer.arm.com/documentation/ihi0051/latest", note: "TKEEP、TLAST 帧边界与反压规范" }
            ],
            lab: "s2/04_axis_dma"
          }
        }
      ],
      deliverable: "FZ5D 2023.1 可复用硬件模板（minimal 与 linux 两版 Tcl 及 XSA）、脉动阵列 OOC 规模与频点扫描报告、经仿真与板上 ILA 验证的 AXI4-Lite 工程，以及跑通的 AXI4-Stream 帧缓冲与 4 KiB Simple DMA 回环工程。",
      aiSave: 10,
      harness: {
        self: ["读懂资源和时序报告，弄清 AXI 五通道握手与 DMA 启动顺序", "对照 FZ5D 硬件手册与原理图，亲自核对 DDR、时钟、MIO 与启动配置"],
        ai: ["把 BD 工程与 OOC 扫描整理为可复现的 Vivado Tcl 脚本", "批量扫描不同 N 规模，从报告自动提取 LUT/FF/DSP/WNS 生成表格与图表", "裸机读写寄存器与 DMA 回环的 C 测试样板、无界面 XSCT 构建脚本"],
        skip: ["在 GUI 里反复手动重建工程", "手抄综合报告数字到表格"]
      },
      resources: [
        { name: "MYIR《MYS-ZU5EV 硬件说明文档》与《FPGA 指导手册》", url: "https://dev.myir.cn/upload/files/product/20230915/16947731614461175.pdf", zh: true, note: "FZ5D 的板级硬件参数、接口编号与 PS 配置参考（受限原理图由课程内部提供）" },
        { name: "FZ5D Vivado 参考模板（zynqmp-vivado-templates）", url: "https://github.com/yanhexiong/zynqmp-vivado-templates/tree/main/fz5_template", zh: true, note: "包含 FZ5D PS 配置、AXI 外设与裸机诊断示例" },
        { name: "AMD UG1037：Vivado AXI Reference Guide", url: "https://docs.amd.com/v/u/en-US/ug1037-vivado-axi-reference-guide", note: "AXI4 / AXI4-Lite / AXI4-Stream 在 Vivado 中的实用指南" },
        { name: "AMD UG1085：Zynq UltraScale+ 技术参考手册（第 35 章 PS–PL 接口）", url: "https://docs.amd.com/r/en-US/ug1085-zynq-ultrascale-trm/Choosing-a-Programmable-Logic-Interface", note: "HPM、HP、HPC 与 DDR 控制器架构，按需查阅" },
        { name: "AMD UG906：Vivado Design Analysis and Closure Techniques", url: "https://docs.amd.com/r/2023.1-English/ug906-vivado-design-analysis/Report-Timing-Summary", note: "时序报告解读与收敛方法" },
        { name: "AMD PG021：AXI DMA Product Guide", url: "https://docs.amd.com/r/en-US/pg021_axi_dma/Direct-Register-Mode-Simple-DMA", note: "Simple DMA 编程与缓存维护参考" }
      ],
      pitfalls: [
        "未做仿真就直接上板：存在 AW/W 顺序、反压缺陷，或非法访问（SLVERR）未正常拉高 valid 完成握手的 AXI4-Lite 从设备接到 PS 后，会直接导致 ARM 总线访问挂死。",
        "直接把 1000/(T−WNS) 估算值或 OOC 频点当成整板频率：接入 PS 和 AXI 互联后的可达频率应以整板布线报告为准。",
        "Simple DMA 先启动 MM2S 再启动 S2MM，或遗漏 Cache 刷新/失效，导致传输超时或读到旧数据；将 40 位 DMA 模板改为 32 位寻址时，须在 Address Editor 中排除 HP0_DDR_HIGH，否则会报 [BD 41-1740]。",
        "Linux 宿主运行 Vivado 2023.1 若遇 realloc(): invalid pointer 崩溃，可在工具子进程单独设置 LD_PRELOAD 与 LC_ALL=C；若同进程导出 XSA 报 Unable to get BIT file，从 routed DCP 新开 Vivado 进程导出即可。"
      ],
      questions: [
        "如果采用服务器远程构建 Vivado 工程、本机连接 JTAG 烧写的方式，建议用 hw_server 远程连接，并把构建步骤统一脚本化（见「和 AI 助手协同」）。"
      ]
    },

    // ==================== S3 ====================
    {
      id: "s3",
      short: "HLS 高层次综合",
      title: "HLS 高层次综合",
      hours: 65,
      domain: "sim",
      layers: ["算子", "硬件"],
      goal: "熟练使用 C++ 与 Vitis HLS 2023.1 编写并行度可控的硬件算子，掌握 PIPELINE、ARRAY_PARTITION、DATAFLOW、m_axi 分块与 2:4 稀疏，并在 FZ5D 上完成实板周期对照。",
      why: "HLS 是研发 AI 加速器效率较高的入口，hls4ml 与 FINN 底层也以 HLS 为主。有软件背景的同学在这一阶段上手通常较快，关键在于把注意力从“程序怎么顺序运行”转换到“报告里的 II、存储端口和调度周期”。",
      reading: [
        { level: "必读", name: "Kastner 等《Parallel Programming for FPGAs》（中译本 pp4fpgas-cn）", url: "https://xupsh.gitbook.io/pp4fpgas-cn/", zh: true, scope: "第 1–4 章、矩阵乘法与 2D 卷积（行缓冲）章节", focus: "系统建立 HLS 硬件优化直觉：流水线、数组分区、任务级数据流、行缓冲与循环分块（存疑处对照 arXiv 英文原版）。" },
        { level: "必读", name: "AMD UG1399《Vitis High-Level Synthesis 用户指南》（2023.1 中文版）", url: "https://docs.amd.com/r/2023.1-简体中文/ug1399-vitis-hls/从命令行运行-Vitis-HLS", zh: true, scope: "从命令行运行 Vitis HLS、优化 pragma、Schedule Viewer、config_array_partition", focus: "查清 PIPELINE/UNROLL/ARRAY_PARTITION/DATAFLOW 语法，以及如何关闭自动分区做教学对照、用 Schedule Viewer 查瓶颈。" },
        { level: "必读", name: "AMD UG1399（2023.1）：AXI Burst Transfers 与 C/RTL Cosim", url: "https://docs.amd.com/r/2023.1-English/ug1399-vitis-hls/AXI-Burst-Transfers", scope: "AXI Burst Transfers、Automatically Verifying the RTL、ap_int/ap_fixed 章节", focus: "掌握 m_axi 自动推断长突发访问的前提、cosim 联合仿真规范以及定点舍入饱和模式。" },
        { level: "按需查阅", name: "Xilinx/Vitis-HLS-Introductory-Examples（2023.1 tag）", url: "https://github.com/Xilinx/Vitis-HLS-Introductory-Examples/tree/2023.1", scope: "Pipelining/Loops/pipelined_loop 与 Task_level_Parallelism/Control_driven/Channels/simple_fifos", focus: "参照官方最小示例的 C++ 与 Tcl 写法，注意 2023.1 tag 中没有顶层 Array/ 目录。" },
        { level: "按需查阅", name: "AMD Cache Coherency Wiki（ZynqMP）", url: "https://xilinx-wiki.atlassian.net/wiki/spaces/A/pages/18842098", scope: "HP 非一致接口的软件 Cache 维护小节", focus: "S3 分块 GEMM 上板时核对裸机 Xil_DCacheFlushRange / InvalidateRange 的调用时机。" },
        { level: "进阶", name: "Cong 等《FPGA HLS Today: Successes, Challenges, and Opportunities》（ACM TRETS 2022）", url: "https://doi.org/10.1145/3530775", scope: "第 1–3 节", focus: "从学术与工程视角了解现代 HLS 的能力边界及常见性能瓶颈来源。" }
      ],
      concepts: [
        "四步流程：C 仿真（csim）→ 综合（csynth）→ C/RTL 联合仿真（cosim）→ 导出 Vivado IP。",
        "三套吞吐指标：循环 II、每拍有效 MAC 数、端到端延迟与事务启动间隔。",
        "PIPELINE、UNROLL 与 ARRAY_PARTITION：算力展开必须配合存储切分，端口不足时会直接限制并行度。",
        "DATAFLOW：函数级任务流水，通过 hls::stream（FIFO）或双缓冲让读写与计算重叠。",
        "任意精度类型：ap_int、ap_fixed 及其舍入（AP_RND）与饱和（AP_SAT）模式，直接对应量化位宽。",
        "常用接口：m_axi（128-bit 突发访问 DDR）、s_axilite（控制寄存器与参数）、axis（流式接口）。",
        "循环分块（tiling）与跨 K-tile 片上累加：降低 DDR 往返流量，并兼容非整除尾块。"
      ],
      tasks: [
        {
          id: "basics",
          code: "S3-01",
          t: "跑通三组基础 HLS 对照实验（Loop Pipeline、Dataflow 与 Array Partition），量化对比基线与优化版的延迟、II 与资源",
          frag: true,
          board: false,
          how: {
            why: "先通过简短示例看清每条优化指令改变了什么硬件结构，再编写完整算子。工作区 s3/01_hls_basics/ 已自包含全部三组实验（无需外部克隆），前两组提取自官方 2023.1 Apache-2.0 示例并适配 FZ5D，第三组为自建 ARRAY_PARTITION 对照骨架。",
            steps: [
              "进入 s3/01_hls_basics/01_pipelined_loop/，先按默认 run_hls.tcl（已设 config_compile -pipeline_loops 0）观察无流水基线，再在 sol_opt 的 TODO 处加入 set_directive_pipeline -II 1 loop_pipeline/LOOP_J，对比 csynth/cosim 延迟（~2041 → ~405 拍）与资源。",
              "进入 s3/01_hls_basics/02_simple_fifos/，在 sol_opt 的 TODO 处开启 DATAFLOW 与浅 FIFO（depth=2），对比串行基线与任务级流水的单次延迟（~311 → ~107 拍）及 3 帧连续 cosim 总耗时（~917 → ~405 拍）。",
              "进入 s3/01_hls_basics/03_array_partition/（已设 config_array_partition -throughput_driven off 防止自动分区掩盖冲突），在 sol_opt 的 TODO 处对 buf 添加 cyclic factor=4 分区，验证 COMPUTE 循环 II 从 4 降至 1、延迟从 ~328 降至 ~136 拍，并尝试改为 block 分区对照端口冲突。"
            ],
            done: "三组实验的 sol_base 与 sol_opt 均在 xczu5ev-sfvc784-1-i、4 ns 下通过 csim/csynth/cosim，完成对照数据记录，能说清 PIPELINE、DATAFLOW 与 ARRAY_PARTITION（含 cyclic vs block）各自解决的瓶颈与资源代价。",
            refs: [
              { name: "Xilinx/Vitis-HLS-Introductory-Examples（2023.1 tag）", url: "https://github.com/Xilinx/Vitis-HLS-Introductory-Examples/tree/2023.1", note: "前两组官方示例来源（已内置于 s3/01_hls_basics/）" },
              { name: "AMD UG1399（2023.1）：config_array_partition", url: "https://docs.amd.com/r/2023.1-English/ug1399-vitis-hls/config_array_partition", note: "关闭自动分区以复现清晰对照" }
            ],
            lab: "s3/01_hls_basics"
          }
        },
        {
          id: "gemm",
          code: "S3-02",
          t: "编写 32×32 INT8→INT32 GEMM，分 5 档从朴素三重循环逐步优化至多 MAC/拍并行，每档记录延迟、II、MAC/拍与资源",
          frag: true,
          board: false,
          how: {
            why: "GEMM 是整条路线的核心算子。分阶段排障能够依次体会端口受限、累加依赖与并行展开的效果和代价，并建立多指标评估习惯。",
            steps: [
              "v0（朴素基线）：写出 gemm(int8 A[32][32], int8 B[32][32], int32 C[32][32]) 的三重循环及软件参考测试，csim 通过后在 4 ns（250 MHz）下运行 csynth。",
              "v1（循环流水）：给最内层循环加 PIPELINE，阅读报告中的 II 与 Bottleneck 说明。",
              "v2（存储切分）：针对报告指出的 BRAM 端口竞争，对 A/B 对应维度加 ARRAY_PARTITION，复测延迟与 II。",
              "v3（消除累加依赖）：通过调整循环顺序（如 i-k-j）或片上行部分和缓冲，消除循环携带的写后读依赖。",
              "v4（并行展开）：在 DSP 预算内适度 UNROLL（例如每拍并行 8 个 MAC），对最终版本运行 xsim cosim。",
              "整理 5 档对比表，每行同时列出 cosim 延迟、循环 II、调度 MAC/拍、含装写有效 MAC/拍、DSP、BRAM 与 LUT。"
            ],
            done: "产出至少 5 档实测优化表，最终版本通过 cosim，且每一档的变化都能结合综合报告解释原因（参考实测：32×32 GEMM 从约 16.7 万拍优化至约 6,400 拍，调度 8 MAC/拍）。",
            refs: [
              { name: "Kastner 等《Parallel Programming for FPGAs》矩阵乘章节", url: "https://arxiv.org/abs/1805.03648", note: "循序渐进的 HLS 矩阵乘优化讲解" }
            ],
            lab: "s3/02_int8_gemm"
          }
        },
        {
          id: "conv",
          code: "S3-03",
          t: "分两阶段实现 3×3 卷积：先完成单通道 line buffer + 滑窗（II = 1），再扩展为通道数可配置的多通道 3×3 卷积",
          board: false,
          how: {
            why: "line buffer 使每个输入像素只从外部读取一次，是 FPGA 实现卷积的常见结构。先在单通道下把窗口填充和行尾边界做对，再扩展多通道，调试负担小得多。",
            steps: [
              "先写一个整图数组版的朴素 3×3 卷积作为软件参考，明确 stride = 1、dilation = 1 及边界填充规则。",
              "Part A（单通道流式）：用两行 line buffer 加一个 3×3 窗口移位寄存器实现逐像素流式输入，做到像素循环 II = 1，跑通 csim、csynth 与 cosim。",
              "Part B（多通道可扩展）：将 Cin/Cout 设为可配置参数，支持多通道缓存与通道循环流水，并明确区分“每拍输入一个 beat”、“每拍输出一个有效像素”与“每拍完成全部输出通道”三种吞吐定义。",
              "使用含非方形尺寸（如 32×12）的测试用例通过 cosim，比较朴素版与流式版的延迟及 BRAM/DSP 占用。"
            ],
            done: "Part A 像素循环达到 II = 1，Part B 多通道输出与参考逐项一致，两版均通过 cosim 并导出 IP。",
            refs: [
              { name: "pp4fpgas-cn：2D 卷积与行缓冲章节", url: "https://xupsh.gitbook.io/pp4fpgas-cn/", note: "中文图解 line buffer 与 window buffer 结构" }
            ],
            lab: "s3/03_linebuffer_conv"
          }
        },
        {
          id: "axi-gemm",
          code: "S3-04a",
          t: "为 INT8 GEMM 加入 128-bit m_axi 接口、跨 K-tile 片上累加与尾块支持，扫描 tile 大小并验证 AXI Burst",
          board: false,
          how: {
            why: "实际模型的矩阵尺寸通常大于片上存储，需要从 DDR 分块搬入计算。本任务把纯算子升级为可直接挂载到 PS DDR 总线的完整硬件 IP。",
            steps: [
              "将接口改为 128-bit 宽 m_axi（A、B、C 分设独立 bundle 减少通道竞争），维度参数（M, N, K）与基地址走 s_axilite，采用 -flow_target vivado 与 ap_ctrl_hs。",
              "实现三重分块：输出块 C 留在片上缓冲，遍历全部 K-tile 累加完毕后再写回 DDR，并兼容不能被 tile 整除的尾块（如 35×27×47 与 1×1×1 用例）。",
              "分别以 tile = 16、32、64 在 256×256×256 上运行 csim、csynth 与 cosim，检查日志中 A/B/C 三个 bundle 是否都推断出 AXI Burst，记录 tile 大小与延迟、BRAM 的关系。",
              "选定合适配置（如 tile = 32）执行 export_design -format ip_catalog 导出 Vivado IP。"
            ],
            done: "256³ 与非整除尾块用例均通过 cosim；三个 128-bit bundle 均成功推断 burst；整理出 tile 16/32/64 对比表并成功导出 IP。",
            refs: [
              { name: "AMD UG1399（2023.1）：AXI Burst Transfers", url: "https://docs.amd.com/r/2023.1-English/ug1399-vitis-hls/AXI-Burst-Transfers", note: "编写可自动推断长突发访问的代码规范" },
              { name: "AMD UG1399（2023.1）：Automatically Verifying the RTL（Cosim）", url: "https://docs.amd.com/r/2023.1-English/ug1399-vitis-hls/Automatically-Verifying-the-RTL", note: "C/RTL 联合仿真与波形核对" }
            ],
            lab: "s3/04_tiled_axi_gemm"
          }
        },
        {
          id: "board-gemm",
          code: "S3-04b",
          t: "将分块 GEMM IP 接入 FZ5D PS（HPM0 + HP0），运行裸机程序验证 Cache 维护流程，并对照 CPU 墙钟与 PL 周期数",
          board: true,
          how: {
            why: "在扩展稀疏之前，先让稠密分块 GEMM 在 FZ5D 板上跑通。这一步可以直观体会 Cache 一致性维护与不同计时口径之间的差别。",
            steps: [
              "在 S2 的 FZ5D 模板中加入导出的分块 GEMM IP：s_axilite 接 M_AXI_HPM0_FPD，m_axi 接 S_AXI_HP0_FPD（同时可挂一个自由运行的 PL 周期计数器），完成布线确认 WNS/WHS ≥ 0 后导出 XSA。",
              "编写 Vitis 裸机测试程序（或通过无界面 XSCT + AArch64 GCC 构建 ELF），在 DDR 低 2 GiB 分配对齐的 A、B、C 缓冲区。",
              "规范维护 Cache 所有权：CPU 写入 A、B 后先执行 Xil_DCacheFlushRange；启动 IP 并带超时等待 ap_done；读取结果前对 C 执行 Xil_DCacheInvalidateRange，再与 CPU 整数参考逐项比对。",
              "分别用 XTime 记录 CPU 端墙钟（含启动与轮询）以及 PL 计数器记录硬件周期，换算为微秒后与 HLS cosim 报告的延迟对照，分析差距来源（DDR 访问延迟、总线仲裁与 AXI-Lite 轮询）。"
            ],
            done: "FZ5D 板上 256×256 与尾块用例结果逐项一致；整理出 HLS 预估拍数、PL 实测拍数与 CPU 墙钟的三口径对照说明。",
            refs: [
              { name: "AMD Cache Coherency Wiki（ZynqMP）", url: "https://xilinx-wiki.atlassian.net/wiki/spaces/A/pages/18842098", note: "HP 口非一致场景下 Flush/Invalidate 的标准做法" }
            ],
            lab: "s3/04_tiled_axi_gemm"
          }
        },
        {
          id: "sparse",
          code: "S3-05",
          t: "进阶：实现沿 K 维的 2:4 结构化稀疏 INT8 GEMM，与同一份剪枝权重的稠密版对比资源、周期与存储占用",
          board: false,
          how: {
            why: "2:4 结构化稀疏是 S6、S9 软硬件协同的预演。亲手完成压缩编码与硬件解码，可以清楚看到“权重减半”与实际存储、DSP、延迟收益之间的换算关系。",
            steps: [
              "定义沿 K 维的 2:4 打包格式：每 4 个连续权重最多保留 2 个非零 INT8，存 2 个 8-bit 值加 2 个 2-bit 索引，共 20 bit/组（相对稠密 32 bit 裸存储节省 37.5%），并明确尾组与全零组处理方式。",
              "编写压缩脚本生成稀疏权重包，同时保留“同一份剪枝权重的稠密表示”作为逐项比对参考（不直接拿未剪枝权重与稀疏版比数值）。",
              "在 HLS 中按 2-bit 索引从激活窗口挑出对应的 2 个激活值与非零权重乘加，运行 csim、csynth 与 cosim。",
              "对比稠密版与稀疏版的 DSP、BRAM18K、紧凑字节数与周期数，分析为何 DSP 和存储立刻下降而延迟加速还依赖供数带宽配合。"
            ],
            done: "稀疏版与同剪枝权重的稠密版逐项一致并通过 cosim；整理出包含 DSP、BRAM、存储字节（核验 37.5% 裸节省）与周期数的对比表。",
            lab: "s3/05_sparse_2of4"
          }
        }
      ],
      deliverable: "一份 FZ5D 250 MHz（4 ns）下的 HLS 优化与实测报告：包含基础 pragma 对照、GEMM 五档优化表、两阶段 3×3 卷积、分块 m_axi GEMM（含 burst 报告与 FZ5D 板上三口径计时）以及 2:4 稀疏对比表。",
      aiSave: 10,
      harness: {
        self: ["每一步 pragma 改动自己完成，并结合报告解释 II、每拍 MAC 数与资源变化原因", "line buffer、跨 K-tile 累加与 2:4 稀疏的数据流设计"],
        ai: ["csim → csynth → cosim → export_design 的命令行 Tcl 脚本", "tile 大小与 pragma 组合的批量扫描与 CSV 汇总", "C++ testbench 的边界用例与随机参考生成"],
        skip: ["在 GUI 里逐组手动点击跑 pragma 实验"]
      },
      resources: [
        { name: "AMD UG1399（2023.1 中文版）：从命令行运行 Vitis HLS 与优化指南", url: "https://docs.amd.com/r/2023.1-简体中文/ug1399-vitis-hls/从命令行运行-Vitis-HLS", zh: true, note: "2023.1 官方参考，覆盖全部 pragma 与报告解读" },
        { name: "pp4fpgas-cn：《Parallel Programming for FPGAs》中文翻译", url: "https://xupsh.gitbook.io/pp4fpgas-cn/", zh: true, note: "适合入门的 HLS 教材中译本，存疑处对照英文原版" },
        { name: "Kastner 等《Parallel Programming for FPGAs》（英文原版）", url: "https://arxiv.org/abs/1805.03648", note: "免费开放教材，GEMM、卷积与前缀和讲解清晰" },
        { name: "Xilinx/Vitis-HLS-Introductory-Examples（2023.1 tag）", url: "https://github.com/Xilinx/Vitis-HLS-Introductory-Examples/tree/2023.1", note: "官方最小示例集，注意切换至 2023.1 tag" },
        { name: "Xilinx/Vitis-Tutorials", url: "https://github.com/Xilinx/Vitis-Tutorials", note: "进阶 HLS 与系统优化官方教程" }
      ],
      pitfalls: [
        "使用了动态内存分配（new/malloc）、递归或依赖堆分配的 STL 容器，导致无法综合（部分编译期定长容器如 std::array 可综合，具体以 UG1399 为准）。",
        "只过 csim 不跑 cosim，或在 cosim testbench 里通过函数指针调用顶层函数导致插桩失败。",
        "2023.1 默认开启自动数组分区（throughput_driven），做对照实验时未关闭导致基线和优化版均显示 II = 1。",
        "盲目 UNROLL 撑爆资源，或滥用 DEPENDENCE false 掩盖真实数据依赖导致仿真与硬件结果不一致。"
      ],
      questions: []
    },

    // ==================== S4 ====================
    {
      id: "s4",
      short: "加速器架构",
      title: "AI 加速器体系结构（可与 S3 并行）",
      hours: 60,
      domain: "sim",
      layers: ["硬件", "编译"],
      goal: "学会用 Roofline、数据复用与存储层次建模，定量估算模型在 FZ5D 上的性能上限和瓶颈，并确定一套可复现的整数推理数学规格。",
      why: "这一阶段区分“会写单个算子”和“会设计加速器架构”。先算清每层的算力带宽比和片上存储能否装下，再动手写 RTL/HLS，可以避免设计出大部分时间都在等 DDR 数据的计算阵列。",
      reading: [
        { level: "必读", name: "V. Sze 等《Efficient Processing of Deep Neural Networks》", url: "http://eyeriss.mit.edu/tutorial.html", scope: "第 4–6 章（Hardware Architectures、Dataflows、Precision & Sparsity）", focus: "建立数据复用、片上存储层次、量化与稀疏硬件代价的系统框架；若未借到原书，可先读作者公开的 MIT 教程分章幻灯片。" },
        { level: "必读", name: "Williams 等《Roofline: An Insightful Visual Performance Model》（CACM 2009）", url: "https://doi.org/10.1145/1498765.1498785", scope: "全文（约 8 页）", focus: "掌握算力上限、带宽上限、算术强度及多级带宽屋顶的建模方法，用于搭建 FZ5D 三边界 Roofline。" },
        { level: "必读", name: "Zhang 等《Optimizing FPGA-based Accelerator Design for Deep CNNs》（FPGA 2015）", url: "https://doi.org/10.1145/2684746.2689060", scope: "第 3–4 节（Loop Tiling 与 Roofline 联合设计空间搜索）", focus: "学习如何联合计算阵列并行度、DDR 流量与片上缓存约束搜索卷积循环分块参数。" },
        { level: "必读", name: "Chen 等《Eyeriss: A Spatial Architecture for Energy-Efficient Dataflow for CNNs》（ISCA 2016）", url: "https://eems.mit.edu/wp-content/uploads/2016/04/eyeriss_isca_2016.pdf", scope: "第 2–4 节（数据复用分类与 Row Stationary 数据流）", focus: "系统比较 WS、OS、RS 三种数据流在片上存储与访存能耗上的权衡。" },
        { level: "必读", name: "Han 等《EIE: Efficient Inference Engine on Compressed Deep Neural Network》（ISCA 2016）", url: "https://arxiv.org/abs/1602.01528", scope: "第 2–4 节（CSC 压缩存储与 PE 架构）", focus: "理解非结构化稀疏的索引解码与负载不均问题，明确为何工程上优先采用 2:4 结构化稀疏。" },
        { level: "按需查阅", name: "AMD UG579（DSP48E2）、UG573（UltraRAM）与 ONNX QuantizeLinear 规范", url: "https://docs.amd.com/v/u/en-US/ug579-ultrascale-dsp", scope: "DSP48E2 乘加结构；URAM288 块粒度；ONNX round-to-even 舍入与饱和", focus: "为 FZ5D 建精确存储块模型（144 RAMB36 + 64 URAM288）及编写整数 Requantize 参考脚本时查阅。" }
      ],
      concepts: [
        "Roofline 三边界建模：全片物理上限、HP 端口接口上限与实测带宽上限，区分理想流量下界与分块后实际流量。",
        "数据复用方式：权重固定（WS）、输出固定（OS）、行固定（RS / Eyeriss）的存储与带宽权衡。",
        "两类加速器架构：逐层流水的数据流架构（FINN / hls4ml）与通用可编程覆盖层（Overlay / DPU / 自研 GEMM 引擎）。",
        "片上缓冲规划与 tiling 参数搜索：结合 FZ5D 144 RAMB36 + 64 URAM288 与双缓冲约束。",
        "全整数 Requantize 与残差对齐：INT8×INT8→INT32 累加、定点乘数右移、舍入与饱和。",
        "量化演进路径：先用对称 INT8（权重 per-channel、激活 per-tensor）跑通全流程，再按需尝试 W4A8、分组量化与混合精度。",
        "稀疏硬件代价：非结构化稀疏因索引与负载不均难以兑现加速，2:4 与块稀疏更便于硬件实现。"
      ],
      tasks: [
        {
          id: "profile",
          code: "S4-01",
          t: "锁定 torchvision ResNet-18（1×3×224×224），用 Python 统计各卷积与全连接层的 MAC、OP、权重字节、激活读写下界及残差活跃峰值",
          frag: true,
          board: false,
          kind: "analysis",
          how: {
            why: "先建立准确的逐层计算量与字节量清单，后面的 Roofline 和分块分析才有可靠输入。固定模型版本、输入尺寸与公式，可以保证同组同学的数据口径一致。",
            steps: [
              "加载 torchvision 的 ResNet-18（IMAGENET1K_V1），固定输入 1×3×224×224，记录权重文件哈希以防版本不一致。",
              "遍历全部 20 个 Conv2d 和 1 个 Linear（区分 groups、stride、kernel size），计算每层的 MAC、OP（2×MAC）、INT8 权重字节和输入/输出激活字节，核对整网总计约 1.814 GMAC（3.628 GOP）。",
              "沿残差支路追踪激活张量的生命周期（从生成到最后消费），计算片上缓存残差所需的峰值活跃字节（约 200 KiB），导出为 resnet18_layers.csv。"
            ],
            done: "生成可复现的 resnet18_layers.csv，整网 MAC/OP 与各层形状核对无误，标出残差活跃内存峰值所在层。",
            refs: [
              { name: "Torchvision Models 文档", url: "https://docs.pytorch.org/vision/stable/models.html", note: "锁定 ResNet-18 IMAGENET1K_V1 权重口径" }
            ],
            lab: "s4/01_resnet18_profile"
          }
        },
        {
          id: "roofline",
          code: "S4-02",
          t: "以 FZ5D（XCZU5EV）为目标绘制三边界 Roofline 图，同时标出每层的理想下界与分块后实际算术强度",
          frag: true,
          board: false,
          kind: "analysis",
          how: {
            why: "直观区分 ResNet-18 中哪些层受限于算力、哪些层（如浅层大特征图、逐点卷积或全连接层）受限于 HP 端口带宽，为后续数据流设计提供依据。",
            steps: [
              "在双对数坐标下绘制 FZ5D 的三条 Roofline：全片 624 GOPS / 19.2 GB/s、双 HP + 32×32 阵列的 512 GOPS / 8.0 GB/s、单 HP + 32×32 阵列的 512 GOPS / 4.0 GB/s。",
              "将任务 1 的 21 层按“理想最小流量（每权重/激活仅读一次）”打点，再按“分块后计入激活重读与部分和的实际流量”打第二组点，观察算术强度向左偏移的幅度。",
              "在脚本中预留一条实测持续带宽曲线接口，待 S5 测出 FZ5D 真实 DMA 带宽后叠画对比。"
            ],
            done: "生成清晰的 fz5d_roofline.png 与逐层瓶颈分类 CSV，能够说明哪些层因分块或端口限制从算力受限转为带宽受限。",
            refs: [
              { name: "Williams et al., Roofline: An Insightful Visual Performance Model, CACM 2009", url: "https://doi.org/10.1145/1498765.1498785", note: "Roofline 建模原文" }
            ],
            lab: "s4/02_fz5d_roofline"
          }
        },
        {
          id: "tiling",
          code: "S4-03",
          t: "精读 Zhang FPGA'15 与 Eyeriss，手算并脚本扫描 ResNet-18 代表层在 FZ5D 片上存储约束下的 WS/OS/RS 分块方案",
          frag: true,
          board: false,
          kind: "analysis",
          how: {
            why: "单纯读论文容易停留在概念层面。把真实卷积层代入 FZ5D 的 144 RAMB36 + 64 URAM288 中扫一遍参数，才能真正理解分块与存储层次的约束关系。",
            steps: [
              "精读 Zhang et al. FPGA'15（循环分块、计算与带宽匹配）与 Chen et al. Eyeriss ISCA'16（Row Stationary 数据流），整理一页核心公式笔记。",
              "选取 ResNet-18 两个典型层（如特征图较大的 layer2.0.conv1 与通道较深的 layer4.0.conv1），手工代入一组 (Tm, Tn, Tr, Tc) 计算输入/权重/部分和缓冲大小及 DDR 总流量。",
              "编写 Python 扫描脚本，在 FZ5D 144 RAMB36 + 64 URAM288（含双缓冲）约束下对比 WS、OS、RS 三种数据流的合法候选与最低 DDR 流量方案，导出最优 tile 表。"
            ],
            done: "有一页论文笔记、一份手算核对记录与一份最优 tile 扫描表，能解释浅层与深层为何适合不同的分块比例。",
            refs: [
              { name: "Zhang et al., Optimizing FPGA-based Accelerator Design for Deep CNNs, FPGA 2015", url: "https://doi.org/10.1145/2684746.2689060", note: "Roofline 与循环分块设计空间探索经典论文" },
              { name: "Chen et al., Eyeriss, ISCA 2016", url: "https://eems.mit.edu/wp-content/uploads/2016/04/eyeriss_isca_2016.pdf", note: "数据复用与行固定数据流" }
            ],
            lab: "s4/03_tile_sweep"
          }
        },
        {
          id: "sparse-read",
          code: "S4-04",
          t: "精读 EIE 论文，比较非结构化稀疏与 2:4 结构化稀疏在硬件解码、索引开销与负载不均上的差异",
          frag: true,
          board: false,
          kind: "read",
          how: {
            why: "模型剪去 90% 权重并不意味着硬件能自动快 10 倍。读完 EIE 可以明白非结构化稀疏在索引路由与负载平衡上的真实代价，从而理解本路线优先选用 2:4 稀疏的原因。",
            steps: [
              "通读 Han et al. EIE（ISCA 2016），画清 CSC 压缩格式如何驱动 PE 内的零跳过乘加。",
              "结合 S3 的 2:4 稀疏实现，列一张小表对比 CSC、Bitmask 与 2:4 三种格式：每个非零值的索引位宽、解码电路复杂度、是否存在 PE 间负载不均。",
              "把结论记入阶段笔记，作为 S6 与 S9 稀疏扩展的架构依据。"
            ],
            done: "整理出三种稀疏格式的硬件代价对比表，能说明稀疏率不等于加速比的三个硬件原因。",
            refs: [
              { name: "Han et al., EIE: Efficient Inference Engine on Compressed Deep Neural Network, ISCA 2016", url: "https://arxiv.org/abs/1602.01528", note: "压缩稀疏模型硬件推理代表作" }
            ]
          }
        },
        {
          id: "requant",
          code: "S4-05",
          t: "确认「量化与数据格式约定」默认项，编写确定性的整数 conv/linear → bias → requantize 与残差 Add 参考脚本",
          frag: true,
          board: false,
          kind: "analysis",
          how: {
            why: "如果在 S4 就把定点乘数、右移舍入（round-to-nearest-even）和饱和区间落成可执行参考代码，到 S6 做逐层比对时就能把硬件与软件之间的 ±1 LSB 差异查得明明白白。",
            steps: [
              "逐条核对页面底部的「量化与数据格式约定」（c0–c9），前期全部按默认项确认。",
              "编写 requant_golden.py：实现整数乘加 → 加 INT32 bias → 64 位定点乘数与右移（round-to-nearest-even）→ 饱和至 [-128, 127]，以及双分支不同 scale 的残差 Add 对齐。",
              "编写单元测试覆盖随机样本、正负极值溢出、tie-to-even 边界与单层卷积核对，验证未饱和样本相对真实浮点倍率的最大误差不超过 0.5 LSB。"
            ],
            done: "requant_golden.py 全部单元测试通过（未饱和误差 ≤ 0.5 LSB），作为 S6 逐层比对的参考实现。",
            refs: [
              { name: "ONNX QuantizeLinear 算子规范", url: "https://onnx.ai/onnx/operators/onnx__QuantizeLinear.html", note: "标准 round-to-even 舍入与饱和定义" }
            ],
            lab: "s4/05_requant_golden"
          }
        }
      ],
      deliverable: "一份针对 EdgeBoard FZ5D（XCZU5EV）的加速器设计文档：包含 ResNet-18 逐层统计、FZ5D 三边界 Roofline、基于 144 RAMB36 + 64 URAM288 的最优 tile 规划、稀疏格式对比结论，以及通过单测的整数 Requantize 参考代码。这是进入模型部署前的最后一个里程碑。",
      aiSave: 6,
      harness: {
        self: ["精读三篇核心论文，做出面向 FZ5D 的阵列规模、数据流与存储划分决策"],
        ai: ["ResNet-18 逐层统计、FZ5D 三边界 Roofline 画图与 tile 扫描脚本", "辅助读论文、解释公式与术语（关键数字回原文核对）"],
        skip: ["手算 21 层每一层的 MAC 和激活字节"]
      },
      resources: [
        { name: "Zhang et al., Optimizing FPGA-based Accelerator Design for Deep CNNs, FPGA 2015", url: "https://doi.org/10.1145/2684746.2689060", note: "Roofline + 循环分块的经典范例" },
        { name: "Chen et al., Eyeriss, ISCA 2016", url: "https://eems.mit.edu/wp-content/uploads/2016/04/eyeriss_isca_2016.pdf", note: "数据复用与行固定数据流" },
        { name: "Han et al., EIE, ISCA 2016", url: "https://arxiv.org/abs/1602.01528", note: "稀疏压缩模型的硬件推理" },
        { name: "Williams et al., Roofline, CACM 2009", url: "https://doi.org/10.1145/1498765.1498785", note: "性能上限可视化分析方法" },
        { name: "AMD UG579（DSP48E2）与 UG573（UltraRAM）", url: "https://docs.amd.com/v/u/en-US/ug579-ultrascale-dsp", note: "查询 Zynq UltraScale+ 乘加器与片上存储物理规格" }
      ],
      pitfalls: [
        "只画 19.2 GB/s 的 DDR 理论上限，不画 HP 端口上限（单口 4 GB/s、双口 8 GB/s），导致估算速度过于乐观。",
        "算片上缓存只加总字节数，忽略双缓冲（×2）以及 RAMB36/URAM288 的块粒度约束。",
        "把稀疏率等同于加速比，忽略索引开销、地址对齐和负载不均。"
      ],
      questions: [
        "S6 导出量化模型时，建议优先采用 ONNX Runtime 静态 QDQ 路径（格式统一，不受 PyTorch 旧量化接口迁移影响）；如果量化同学提供自定义权重，只要按「量化与数据格式约定」导出即可直接接入。"
      ]
    },

    // ==================== S5 ====================
    {
      id: "s5",
      short: "Linux 与集成",
      title: "嵌入式 Linux 与系统集成",
      hours: 46,
      domain: "board",
      layers: ["运行时", "硬件"],
      goal: "在 FZ5D 上用锁定 Linux 镜像跑起完整系统，理解 ZynqMP 启动链、设备树、动态比特流加载与 DMA 驱动，并从 Python 用户态稳定调用自研 GEMM 加速器。",
      why: "模型部署离不开 Linux 生态（Python、ONNX Runtime、OpenCV、网络），但构建系统镜像只是手段。AMD 已宣布 PetaLinux 2026.2 为最后一版（2027.1 移除）并转向基于 Yocto 的 EDF。主线直接使用锁定好的 FZ5D Linux 镜像起步，把时间集中在启动链、设备树、UIO、DMA 与性能剖析上。",
      reading: [
        { level: "必读", name: "Bootlin《Embedded Linux System Development》公开讲义", url: "https://bootlin.com/training/embedded-linux/", scope: "Bootloaders、Kernel & Device Tree、Cross-compilation、Root Filesystem 章节", focus: "不绑定具体构建工具，将嵌入式 Linux 启动链、设备树、交叉编译与根文件系统一次理清。" },
        { level: "必读", name: "MYIR《MYS-ZU5EV Linux 系统开发指南》（课程内部提供）", zh: true, scope: "第 6.1–6.2 节（设备树与 GPIO）、SD 启动说明", focus: "对照 FZ5D 实际板级设备树结构、MIO 编号及 SD1 启动方式。" },
        { level: "必读", name: "AMD UG1085 & UG1283（ZynqMP 启动与 Bootgen）", url: "https://docs.amd.com/r/en-US/ug1085-zynq-ultrascale-trm/Platform-Management-and-Boot", scope: "UG1085 Platform Management and Boot；UG1283 ZynqMP BOOT.BIN 结构", focus: "弄清 BootROM、FSBL、PMUFW、TF-A 与 U-Boot 的职责分工及固件版本配对要求。" },
        { level: "必读", name: "Devicetree Specification 与 Linux Kernel Overlay / FPGA Region 文档", url: "https://docs.kernel.org/devicetree/overlay-notes.html", scope: "Devicetree 规范第 2 章；Kernel Docs Overlay Notes 与 FPGA Region", focus: "编写静态设备树节点以及动态 `.dtbo` overlay、使用 `fpgautil` 运行时换比特流前必读。" },
        { level: "必读", name: "Linux Kernel Docs：UIO HOWTO & DMA-API HOWTO", url: "https://docs.kernel.org/core-api/dma-api-howto.html", scope: "Userspace I/O HOWTO；Dynamic DMA Mapping Guide（coherent 与 streaming map）", focus: "明确控制面（UIO mmap）与数据面（内核 DMA API 分配连续缓冲与 Cache 维护）的边界。" },
        { level: "按需查阅", name: "U-Boot FIT Image Howto 与 AMD XRT Execution Model", url: "https://docs.u-boot.org/en/latest/usage/fit/howto.html", scope: "FIT 镜像打包格式；XRT/zocl 运行时模型概览", focus: "了解内核与 DTB 如何打包进 FIT，以及自研薄驱动与 XRT 正规栈的架构取舍。" },
        { level: "进阶", name: "Yocto Project 文档、AMD EDF 迁移指南与 UG1742（PetaLinux 退役公告）", url: "https://edf.docs.amd.com/en/latest/petalinux-to-edf-migration-guide.html", scope: "Yocto System Requirements、Layer/Recipe 机制、PetaLinux 2026.2 退役说明", focus: "执行选做的 Yocto 镜像源码复现或定制根文件系统时查阅。" }
      ],
      concepts: [
        "启动链与固件配对：FSBL、PMUFW、TF-A、U-Boot、FIT/Kernel、DTB、RootFS 的先后次序与版本对应。",
        "镜像策略：主线使用实验室锁定的 FZ5D Yocto 镜像快速切入系统集成；PetaLinux 2026.2 后退役，长期方向为 Yocto / AMD EDF。",
        "设备树（Device Tree）：描述外设寄存器地址、中断、时钟（如 FCLK0）与连续内存池（CMA）。",
        "静态加载与动态加载：先用静态 PL + DTB 跑通功能，再掌握 fpga_full + Device Tree Overlay（fpgautil）运行时切换比特流。",
        "用户态访问与 DMA：UIO 负责控制寄存器映射；薄 Platform Driver + Linux DMA API 负责物理连续缓冲与 Cache 维护。",
        "裸机仍是可选方案：不需要网络与大生态的极限内存实验（如特定 LLM 测试）可保留裸机路径。"
      ],
      tasks: [
        {
          id: "boot",
          code: "S5-01a",
          t: "用实验室锁定的 FZ5D Yocto 镜像制作 TF 启动卡，从 J4（SD1）上电启动 Linux 并完成串口检查与网口 SSH 登录",
          board: true,
          how: {
            why: "先拿到一个版本锁定、能通过 SSH 登录的 64 位 Linux 系统，避免把前期时间耗在冗长的镜像编译排错上。",
            steps: [
              "获取实验室锁定的 FZ5D Linux 镜像包并先校验 SHA-256，解压后写入 TF 卡（确认目标设备号，避免误写宿主机磁盘）。",
              "将 TF 卡插入 FZ5D 的 J4 卡槽，把 SW1 拨至 SD1 模式（OFF、ON、OFF、ON），接好 J13 调试串口与千兆网线。",
              "上电查看串口输出：确认 Bootmode 为 SD_MODE1、识别出 8 GiB DRAM、内核正常启动并挂载 TF 卡 ext4 分区。",
              "登录后检查 uname -a、free -h（核对可用内存与 CMA）与 ip addr，再从宿主机测试 SSH 登录与 scp 文件传输。"
            ],
            done: "FZ5D 从 SD1 冷启动进入 Linux，串口无严重 PM/IPI 报错，宿主机可稳定 SSH 登录。",
            refs: [
              { name: "Bootlin 嵌入式 Linux 公开讲义", url: "https://bootlin.com/training/embedded-linux/", note: "启动链、交叉编译与设备树入门资料" },
              { name: "AMD UG1085：Platform Management and Boot", url: "https://docs.amd.com/r/en-US/ug1085-zynq-ultrascale-trm/Platform-Management-and-Boot", note: "ZynqMP 启动模式与各阶段固件职责" }
            ],
            lab: "s5/01_boot_and_image"
          }
        },
        {
          id: "bootchain",
          code: "S5-01b",
          t: "对照 FZ5D 实机启动日志，画一张启动链示意图，标清 BOOT.BIN、FIT、设备树与 PL 比特流分别在哪一步加载",
          frag: true,
          board: false,
          kind: "read",
          how: {
            why: "把启动链画清楚后，后面遇到系统起不来或新外设在 /dev 下找不到时，能迅速定位该查 FSBL、U-Boot 还是内核设备树。",
            steps: [
              "保存任务 1 从上电到 login 提示符的完整串口日志，逐段标出 FSBL、PMUFW、TF-A、U-Boot、Linux 内核与用户空间的边界。",
              "画出启动流程图，并在图中分别标出“静态比特流在 BOOT.BIN/U-Boot 加载”与“动态比特流在 Linux 用户态经 fpgautil 加载”两条路径。",
              "整理一份排查速查表：无串口输出查 SW1/DDR/FSBL；停在 U-Boot 查 BOOT.BIN/FIT 路径；内核报 -13 查 PMUFW/TF-A 配对；外设缺失查 DTB。"
            ],
            done: "完成一张附带串口关键字对照的 FZ5D 启动链图与常见启动故障速查表。",
            refs: [
              { name: "AMD UG1283：Zynq UltraScale+ MPSoC Boot and Configuration", url: "https://docs.amd.com/r/2024.1-English/ug1283-bootgen-user-guide/Zynq-UltraScale-MPSoC-Boot-and-Configuration", note: "BOOT.BIN 结构与 Bootgen 打包规范" },
              { name: "U-Boot FIT Image Howto", url: "https://docs.u-boot.org/en/latest/usage/fit/howto.html", note: "理解内核与 DTB 打包进 FIT 的方式" }
            ],
            lab: "s5/01_boot_and_image"
          }
        },
        {
          id: "uio-static",
          code: "S5-02a",
          t: "静态 PL + 设备树 UIO：在 Linux 下映射 S2 的自定义 AXI-Lite 寄存器，通过用户态 C/Python 程序完成读写验证",
          board: true,
          how: {
            why: "先用静态比特流配合设备树 generic-uio 跑通控制面，把设备树节点写法、地址映射和用户态 mmap 单独练熟，再引入动态加载。",
            steps: [
              "在设备树的 amba_pl 节点下为 S2 AXI-Lite IP 添加节点（compatible = \"generic-uio\"，reg 与 S2 基地址 0xA0000000 / 0x1000 一致），用 dtc 编译并反编译校验语法。",
              "加载包含 S2 AXI-Lite 比特流的启动包，进系统后检查 /sys/class/uio/uio*/name 与映射范围。",
              "编写用户态测试程序（C 或 Python mmap 打开 /dev/uio0），依次读 ID、写入多组操作数并读回 RESULT 校验，同时对比它与临时诊断工具 devmem 的差异。"
            ],
            done: "用户态 UIO 程序稳定读出正确 ID 且多组加法校验通过，能讲清设备树 reg 属性与 Vivado Address Editor 的对应关系。",
            refs: [
              { name: "Linux Kernel Docs：The Userspace I/O HOWTO", url: "https://docs.kernel.org/driver-api/uio-howto.html", note: "UIO 设备树配置与 mmap 编程规范" },
              { name: "Devicetree Specification（第 2 章）", url: "https://www.devicetree.org/specifications/", note: "设备树语法、reg、compatible 与 phandle" }
            ],
            lab: "s5/02_uio_and_overlay"
          }
        },
        {
          id: "overlay",
          code: "S5-02b",
          t: "运行时动态加载：用 Device Tree Overlay（.dtbo）与 fpgautil 在不重启 Linux 的前提下加载与切换比特流",
          board: true,
          how: {
            why: "系统镜像配好一次后，后续修改 RTL/HLS 只需把新比特流经网口拷到板上，一条 fpgautil 命令即可热切换硬件，大幅提高 S6–S9 的迭代效率。",
            steps: [
              "确认基础设备树已启用 fpga_full（FPGA Region）且编译时保留符号（-@），并用 bootgen -process_bitstream bin 将 .bit 转为 .bit.bin。",
              "编写包含 firmware-name 与目标 PL 节点的 .dts overlay，用 dtc -@ -I dts -O dtb 编译为 .dtbo，将 .bit.bin 与 .dtbo 拷贝至 /lib/firmware。",
              "在板上执行 fpgautil -b <bit.bin> -o <overlay.dtbo> 加载比特流与设备节点，复跑任务 3 的 UIO 测试程序确认生效。",
              "关闭所有占用 /dev/uio* 的进程后执行 fpgautil -R 卸载 overlay，确认设备节点移除（注意卸载 overlay 后 PL 本身仍保持上一次配置）。"
            ],
            done: "在不重启系统的情况下完成加载比特流 → UIO 读写通过 → 卸载 overlay 全流程，留存命令与 dmesg 记录。",
            refs: [
              { name: "Linux Kernel Docs：DeviceTree Overlay Notes", url: "https://docs.kernel.org/devicetree/overlay-notes.html", note: "Overlay 节点结构与加载卸载规则" },
              { name: "Linux Kernel Docs：FPGA Region", url: "https://docs.kernel.org/driver-api/fpga/fpga-region.html", note: "内核 FPGA Manager 与 firmware 加载机制" }
            ],
            lab: "s5/02_uio_and_overlay"
          }
        },
        {
          id: "dma-gemm",
          code: "S5-03a",
          t: "通过薄 Platform Driver（DMA API）在 FZ5D Linux 下用 Python/NumPy 调用 S3/自研 GEMM 加速器并逐项比对",
          board: true,
          how: {
            why: "这是 S6–S9 模型上板运行时的基础链路：Python 准备张量，经驱动写入 DMA 物理连续缓冲，触发 PL 计算后取回结果并与 NumPy 比对。",
            steps: [
              "阅读并针对当前内核（核对 vermagic）构建薄 platform driver：使用 dma_alloc_coherent 分配物理连续缓冲，在 ioctl 中校验 IP ID、检查 DMA 地址范围并启停硬件。",
              "确认设备树已预留足够的 CMA 空间（如 128 MiB），且 32-bit DMA 主口的访问范围落在低 2 GiB 窗口内（驱动相应设置 31-bit DMA mask）。",
              "在板上加载驱动模块（insmod），运行 Python 封装脚本生成随机 INT8 矩阵 A、B，经驱动送入 GEMM 加速器，将返回的 INT32 矩阵 C 与 NumPy (A.astype(np.int32) @ B.astype(np.int32)) 逐元素比对。",
              "补充非对齐尾块尺寸及连续 10 次重复调用测试，确认无内存泄漏与状态残留。"
            ],
            done: "多组尺寸与连续调用结果与 NumPy 100% 一致，dmesg 无 DMA 或缓存异常。",
            refs: [
              { name: "Linux Kernel Docs：Dynamic DMA Mapping Guide（DMA-API HOWTO）", url: "https://docs.kernel.org/core-api/dma-api-howto.html", note: "coherent 与 streaming DMA API 标准用法" }
            ],
            lab: "s5/03_linux_gemm_dma"
          }
        },
        {
          id: "perf-diag",
          code: "S5-03b",
          t: "三口径性能剖析：分别测量端到端墙钟、PL 硬件忙周期与有效载荷带宽，并将实测点补回 S4 的 FZ5D Roofline 图",
          board: true,
          how: {
            why: "将 S4 的理论模型与 S5 的实板数据衔接起来，弄清软件封装、数据拷贝、系统调用和 PL 计算各自占用了多少时间。",
            steps: [
              "在任务 5 的测试脚本中固定矩阵规模（例如 256×512 @ 512×128，预热后跑 10 次取中位数与均值），同时记录端到端墙钟时间、PL 忙周期与单次有效载荷字节数。",
              "分别换算端到端有效算力（GMAC/s）、PL 纯计算算力（TOPS）与应用有效载荷带宽（GB/s），并单独测一段内存拷贝耗时，把 memcpy 与 PL 时间拆开。",
              "将实测点补画到 S4 的 FZ5D Roofline 图中，写一段简要分析，说明当前距离双 HP 8.0 GB/s 上限和 512 GOPS 算力上限的差距主要来自哪里。"
            ],
            done: "完成包含三口径数据的性能剖析报告及更新后的 FZ5D Roofline 图，明确指出当前主要瓶颈。",
            refs: [
              { name: "AMD XRT Execution Model（了解正规商业运行时架构）", url: "https://github.com/Xilinx/XRT/blob/master/src/runtime_src/doc/toc/execution-model.rst", note: "对比自研薄驱动与 XRT/zocl 运行时的设计差异" }
            ],
            lab: "s5/03_linux_gemm_dma"
          }
        },
        {
          id: "yocto-rebuild",
          code: "S5-04",
          t: "选做：在服务器上用锁定的 Yocto / meta-xilinx（或 AMD EDF）层从源码复现构建一次 FZ5D Linux 镜像",
          board: true,
          opt: true,
          how: {
            why: "后续需要升级内核、裁剪根文件系统或将自定义驱动打进默认镜像时，需要具备 Yocto 分层构建能力。",
            steps: [
              "在至少具备 120 GB 空闲磁盘与 16 GB 内存的 Ubuntu 服务器上检查宿主机 locale 与 Yocto 依赖包。",
              "检出实验室锁定的 meta-xilinx、板级 layer 与 sources.lock，阅读 local.conf、bblayers.conf 与板级 machine/DTS 配方。",
              "运行构建脚本生成整卡镜像与固件包，先在 QEMU virt 中验证启动与 SSH，再烧录到 FZ5D 复测。"
            ],
            done: "在服务器上无报错复现整卡镜像构建，能说明 machine、layer、recipe 与 sstate-cache 的作用。",
            refs: [
              { name: "Yocto Project System Requirements", url: "https://docs.yoctoproject.org/6.0/ref-manual/system-requirements.html", note: "宿主机依赖与构建要求" },
              { name: "AMD PetaLinux to EDF Migration Guide", url: "https://edf.docs.amd.com/en/latest/petalinux-to-edf-migration-guide.html", note: "了解 PetaLinux 退役后的官方演进路径" }
            ],
            lab: "s5/04_yocto_rebuild"
          }
        },
        {
          id: "pynq",
          code: "S5-05",
          t: "选做：参考 KV260 为 FZ5D 适配 PYNQ Overlay Python 运行环境",
          board: true,
          opt: true,
          how: {
            why: "PYNQ 可以简化 Python 调用硬件的流程，但 FZ5D 不在官方支持列表中，需要自行维护适配。",
            steps: [
              "阅读 PYNQ Overlay 与硬件元数据（.hwh / .bit）加载机制，确认与 FZ5D 设备树、FPGA Manager 和 Python 版本的兼容性。",
              "在 FZ5D 镜像中移植并验证 pynq 加载一次简单的 AXI-Lite 或 DMA overlay。"
            ],
            done: "在 FZ5D 上通过 Python Overlay 对象成功加载比特流并读写寄存器。",
            refs: [
              { name: "PYNQ Overlay 文档", url: "https://pynq.readthedocs.io/en/latest/pynq_libraries/overlay.html", note: "Overlay API 与 .hwh 解析原理" }
            ],
            lab: "s5/05_pynq_overlay"
          }
        }
      ],
      deliverable: "一台从 SD1 冷启动并可 SSH 登录的 FZ5D Linux 系统、一份实机启动链图、验证通过的 UIO 静态与 Overlay 动态加载流程，以及一个从 Python 调用自研 GEMM 并附三口径性能剖析的测试脚本。",
      aiSave: 10,
      harness: {
        self: ["弄懂启动链、设备树里自研 IP 的地址/中断/时钟配置", "理解 DMA 物理缓冲与 Cache 一致性原理，独立解读三口径性能瓶颈"],
        ai: ["设备树 .dts/.dtbo 编译校验脚本、UIO 与 Python ctypes/ioctl 调用样板", "Yocto 镜像构建报错日志排查", "板上自动化测试与三口径日志收集脚本"],
        skip: ["为了“学全”把 PetaLinux、Yocto、Buildroot、Debian 全编一遍", "无明确需求时从零写复杂内核字符驱动或移植 PYNQ"]
      },
      resources: [
        { name: "Bootlin 嵌入式 Linux 培训资料", url: "https://bootlin.com/training/embedded-linux/", note: "免费公开讲义，启动链、设备树与交叉编译讲解清晰" },
        { name: "AMD UG1085：Platform Management and Boot", url: "https://docs.amd.com/r/en-US/ug1085-zynq-ultrascale-trm/Platform-Management-and-Boot", note: "ZynqMP 启动固件与电源管理架构" },
        { name: "Linux Kernel Docs：UIO HOWTO 与 DMA-API HOWTO", url: "https://docs.kernel.org/core-api/dma-api-howto.html", note: "用户态映射与内核 DMA 映射参考" },
        { name: "AMD UG1742：PetaLinux 退役公告（2026.2 为最后一版）", url: "https://docs.amd.com/r/en-US/ug1742-vitis-release-notes/Future-Deprecation-Notices", note: "了解为何主线改用锁定 Yocto 镜像" },
        { name: "AMD Embedded Development Framework（EDF）文档", url: "https://edf.docs.amd.com/en/latest/hwdev/custom-hardware-development.html", note: "PetaLinux 退役后的官方自定义硬件集成流程" },
        { name: "Xilinx/meta-xilinx", url: "https://github.com/Xilinx/meta-xilinx", note: "AMD 器件的 Yocto 核心层" }
      ],
      pitfalls: [
        "在镜像编译上耗掉过多时间：主线先用锁定镜像跑通 UIO 与 DMA，有定制需求再回过头编 Yocto。",
        "混用不匹配版本的启动固件与内核（如旧版 2019.1/2020.1 启动包配新内核，或跨版本混配 TF-A 与 PMUFW），导致内核报 -13 或外设失效。",
        "把用户态 malloc 指针直接交给 DMA，或漏刷 Cache 读到陈旧数据。",
        "只看端到端耗时而不拆墙钟与 PL 忙周期，误把软件拷贝耗时归因到硬件计算。"
      ],
      questions: [
        "确认实验室 FZ5D 锁定镜像的存放路径与 SHA-256 校验清单，确保同组使用同一基线。"
      ]
    },

    // ==================== S6 ====================
    {
      id: "s6",
      short: "分类模型",
      title: "分类模型",
      hours: 150,
      domain: "board",
      layers: ["编译", "运行时", "算子"],
      goal: "在 FZ5D 上端到端跑通分类模型：建立标准的 PTQ 导出与逐层 golden 比对流程，了解 hls4ml/FINN 的工作原理，并用自研加速器完成稠密与 2:4 稀疏对比及能效测量。",
      why: "分类模型结构规整，是检验“量化、打包、逐层比对、板上运行、功耗测量”整条流程最稳妥的起点。在这里搭好的验证框架和分段计时方法，后面检测、ViT 和 LLM 都可以直接复用。",
      reading: [
        { level: "必读", name: "V. Sze 等《Efficient Processing of Deep Neural Networks》", url: "http://eyeriss.mit.edu/tutorial.html", scope: "第 7 章（Quantization 与 Pruning 的硬件协同实现）", focus: "理解 Conv+BN 融合、定点 requantize、对称量化与剪枝在硬件执行时的精度和资源代价。" },
        { level: "必读", name: "ONNX Runtime Quantization 官方文档", url: "https://onnxruntime.ai/docs/performance/model-optimizations/quantization.html", scope: "Static Quantization、QDQ Format、Quantization Debugging", focus: "掌握对称 INT8 QDQ 量化导出、校准方法与逐层敏感度排查。" },
        { level: "必读", name: "Umuroglu 等《FINN: A Framework for Fast, Scalable Binarized Neural Network Inference》（FPGA 2017）", url: "https://arxiv.org/abs/1612.07119", scope: "第 2–4 节（流式数据流硬件架构与权重常驻设计）", focus: "理解逐层数据流编译器的架构特点，与自研复用型 GEMM 引擎形成对照。" },
        { level: "按需查阅", name: "hls4ml（Vitis Backend）与 FINN（Getting Started / CNV）官方文档", url: "https://fastmachinelearning.org/hls4ml/backend/vitis.html", scope: "hls4ml ReuseFactor 配置；FINN QONNX 图变换与 CNV 示例", focus: "完成 S6 两项开源工具练习时按步骤查阅，明确验收停点。" },
        { level: "按需查阅", name: "AMD PG338（DPUCZDX8G）、UG1414（Vitis AI）与 KV260 Smart Camera 架构", url: "https://docs.amd.com/r/en-US/pg338-dpu/Resource-Utilization", scope: "PG338 Resource Utilization / RAM Usage / Clocking；UG1414 支持算子与分图", focus: "做选做 DPU 基线时核对 64 URAM 限制（参考混合存储 B3136）及 Vitis AI 3.5 / Linux 6.1 版本锁定。" },
        { level: "进阶", name: "PyTorch Quantization 迁移文档（torchao）", url: "https://docs.pytorch.org/docs/main/quantization", scope: "Overview 与 PTQ/QAT 演进路线", focus: "了解 PyTorch 量化接口从旧版 eager/FX 向 torchao 迁移的现状，便于后续对接量化同学模型。" }
      ],
      concepts: [
        "端到端部署流程：ONNX QDQ 量化 → 层融合 → 权重离线打包 → 逐层整数 golden → 硬件执行 → 后处理。",
        "层融合：将 Conv + BN + ReLU 合并为单次硬件乘加、偏置与定点 requantize。",
        "残差连接缓存：在片上或 DDR 中保留捷径分支，按 S4 约定做双分支 scale 对齐。",
        "主机侧瓶颈意识：激活量化、im2col/打包与拷贝往往比 PL 硬件计算耗时更久。",
        "规范评测口径：固定模型、校准与验证集、预处理、预热次数、分位延迟、整板功耗（含空闲基线）与 FPS/W。"
      ],
      tasks: [
        {
          id: "ptq",
          code: "S6-01",
          t: "锁定分类模型（如 ResNet-18）与校准/验证划分，用 ORT 静态 QDQ 完成 INT8 量化，导出 weights.bin、manifest.json 与逐层 golden",
          board: false,
          how: {
            why: "先建立确定、可复查的量化导出流程，把模型精度、张量布局、scale 与每层参考输出全部固定下来。",
            steps: [
              "锁定 FP32 checkpoint、标准预处理、校准集与验证集（如 500–1000 张固定划分），先测出 FP32 基线 Top-1 与 Top-5。",
              "使用 ONNX Runtime 静态 QDQ（权重 per-channel 对称 INT8、激活 per-tensor 对称 INT8）完成 PTQ，确认 Top-1 相对 FP32 绝对下降不超过 1 个百分点。",
              "编写导出脚本生成三类产物：按总线位宽对齐打包的 weights.bin；记录 schema 版本、层名、形状、opset、定点参数与文件 SHA-256 的 manifest.json；以及至少一张固定输入图的逐层浮点与整数 golden。"
            ],
            done: "生成完整的 QDQ 模型、weights.bin、manifest.json 与逐层 golden，精度达标且重复运行产物哈希一致。",
            refs: [
              { name: "ONNX Runtime Quantization 文档", url: "https://onnxruntime.ai/docs/performance/model-optimizations/quantization.html", note: "静态 QDQ 量化与逐层误差排查" },
              { name: "PyTorch Quantization 迁移说明", url: "https://docs.pytorch.org/docs/main/quantization", note: "了解 PyTorch 量化接口向 torchao 的迁移" }
            ],
            lab: "s6/01_ptq_export"
          }
        },
        {
          id: "small-cnn",
          code: "S6-02",
          t: "用自研 INT8 加速器跑通小型 CNN（如 3 层小 CNN / LeNet），对照 S4 整数 golden 完成逐层 bit-exact 核对",
          board: false,
          how: {
            why: "先在 3 层小网络上把权重打包、层融合、定点 requantize 和逐层比对框架验证通过，再迁移到 ResNet，能大幅降低排错难度。",
            steps: [
              "构造一个含 Conv+ReLU+Pool → Conv+ReLU+Pool → FC 的小型 INT8 网络，用 S4 的 requant_golden.py 生成逐层整数参考。",
              "用自研 HLS/RTL 加速器在仿真或 C++ 驱动中逐层执行该网络，每层输出立即与整数 golden 逐元素比对。",
              "人为引入一处常见错误（如漏掉 padding 或 shift 差 1），确认逐层比对脚本能在第一处出错层准确定位。"
            ],
            done: "小 CNN 每一层输出与整数 golden 完全一致（最大误差为 0）。",
            lab: "s6/02_small_cnn_golden"
          }
        },
        {
          id: "hls4ml",
          code: "S6-03",
          t: "工具练习 A：用 hls4ml（Vitis 后端）将 MNIST MLP 转为 HLS 工程，完成 csim 与 csynth/cosim",
          board: false,
          how: {
            why: "了解开源编译框架如何把模型自动转为数据流 HLS 代码，并观察 ReuseFactor 参数对面积和延迟的调节作用。",
            steps: [
              "在独立 Python 环境中安装固定版本的 hls4ml，准备一个小型定点或量化 MNIST MLP。",
              "指定 backend='Vitis' 与器件 xczu5ev-sfvc784-1-i 生成 HLS 工程。",
              "设置两组不同的 ReuseFactor，运行 csim 与 csynth（可选跑 cosim），对比生成的 HLS 代码结构、DSP 用量与延迟。"
            ],
            done: "成功生成并综合 MNIST MLP 的 HLS 工程，能说明 ReuseFactor 与数据流架构的面积/吞吐权衡。",
            refs: [
              { name: "hls4ml Setup 与 Vitis Backend 文档", url: "https://fastmachinelearning.org/hls4ml/backend/vitis.html", note: "Vitis HLS 后端配置与支持算子" }
            ],
            lab: "s6/03_hls4ml_mnist"
          }
        },
        {
          id: "finn",
          code: "S6-04",
          t: "工具练习 B：跑通 FINN 官方 CIFAR-10 CNV 示例，明确记录 QONNX 图变换、RTL 仿真与综合报告停点",
          board: false,
          how: {
            why: "FINN 是低比特数据流编译器的代表。观察它如何将 ONNX 图逐步改写为流式硬件节点，有助于理解硬件编译器的基本思路。",
            steps: [
              "按 FINN 官方 Getting Started 固定环境或容器版本，获取 CIFAR-10 CNV（W1A1 或 W2A2）示例。",
              "将验收停点定在 QONNX 图变换、流式化（streamlining）、转 HLS/RTL 节点、RTL 仿真及综合资源报告（不必强行适配 FZ5D PYNQ bitfile）。",
              "对比 FINN 逐层独占硬件的数据流模式与自研复用型 GEMM 引擎在权重存储与模型切换灵活性上的特点。"
            ],
            done: "跑通 FINN CNV 到仿真与综合报告停点，写清数据流架构与覆盖层（Overlay）架构各自的适用范围。",
            refs: [
              { name: "FINN Getting Started", url: "https://finn.readthedocs.io/en/latest/getting_started.html", note: "环境配置与容器化构建说明" },
              { name: "FINN Example Networks（CNV）", url: "https://github.com/Xilinx/finn/blob/main/docs/finn/example_networks.rst", note: "CIFAR-10 CNV 示例与预期停点" },
              { name: "Umuroglu et al., FINN, FPGA 2017", url: "https://arxiv.org/abs/1612.07119", note: "数据流架构代表论文" }
            ],
            lab: "s6/04_finn_cnv"
          }
        },
        {
          id: "self-resnet",
          code: "S6-05a",
          t: "在 FZ5D 板上用自研加速器部署完整分类模型（ResNet-18 或 YOLO26n-cls），做主机/PL 分段剖析，并对比同剪枝权重下的稠密与 2:4 稀疏延迟",
          board: true,
          how: {
            why: "把完整分类网络部署到 FZ5D Linux 上，先通过 C++ 原生路径消除 Python 调度瓶颈，再在相同剪枝权重上实测 2:4 稀疏的实际延迟收益。",
            steps: [
              "用 C++（或 ORT 自定义算子）将自研 GEMM 加速器接入完整分类模型（ResNet-18 或实验室已验证的 YOLO26n-cls），逐层与任务 1 golden 核对，确保整网输出与离线参考一致。",
              "在 FZ5D 上完成分段计时：拆分图像解码缩放、ARM 端激活量化、矩阵打包、DMA 提交与 PL 硬件执行五段耗时，优先优化占比最高的主机开销。",
              "沿 K 维对模型权重做 2:4 幅值剪枝（记录是否微调与剪枝后精度），在同一份剪枝权重上分别测量稠密 kernel 与 2:4 稀疏 kernel 的延迟，避免把剪枝精度变化与加速比混在一起。"
            ],
            done: "FZ5D 板上跑通完整 INT8 分类模型（精度下降 ≤ 1 个百分点），产出五段耗时分解与同剪枝权重下稠密/稀疏延迟对比表。",
            lab: "s6/05_fz5d_classifier"
          }
        },
        {
          id: "power",
          code: "S6-05b",
          t: "规范测量 FZ5D 整板功耗与能效（FPS/W），建立后续阶段复用的能效评测模板",
          frag: true,
          board: true,
          how: {
            why: "端侧 FPGA 的核心优势常体现在 batch = 1 下的低延迟与能效（FPS/W）。功耗测量需要固定测试条件，数据才具备可比性。",
            steps: [
              "明确测量口径（如 12 V 整板输入功率计读数或板载电源轨传感器），固定供电、风扇状态、输入分辨率、batch = 1 与预热/采样窗口（如预热 20 帧、采样 60 秒）。",
              "分别记录 Linux 空闲基线功耗、纯 ARM CPU 推理功耗与自研 FPGA 加速器推理功耗，算出整板 FPS/W 与增量功耗能效。",
              "把评测脚本与结果沉淀为统一 JSON/CSV 格式，供 S7–S9 复用。"
            ],
            done: "整理出含测试条件说明、空闲基线、推理功耗、FPS 与 FPS/W 的规范能效记录。",
            lab: "s6/05_fz5d_classifier"
          }
        },
        {
          id: "dpu",
          code: "S6-06",
          t: "选做基线：在版本锁定栈（Vivado 2023.1 + Linux 6.1 / Vitis AI 3.5）上为 FZ5D 集成 DPUCZDX8G（如混合存储版 B3136），跑通分类基线并与自研对比",
          board: true,
          opt: true,
          how: {
            why: "做论文基线对比或工业栈评估时，Vitis AI DPU 是常见参照。由于 DPU 绑定独立内核版本，建议另备一张 TF 卡运行，不干扰主线镜像。",
            steps: [
              "核对 AMD Vitis AI 3.5 兼容表与 PG338 资源表，选用符合 FZ5D 64 URAM 约束的 DPU 配置（建议参考 KV260 的混合存储版 B3136：44 URAM + 67 BRAM），确认双倍频时钟、中断与 HP 连接并完成布线。",
              "按 Vitis AI 3.5 系统集成文档构建配套 Linux 6.1 + XRT/zocl + VART 镜像，导出 arch.json。",
              "使用 Vitis AI 量化编译器生成对应 fingerprint 的 .xmodel，在 FZ5D 上跑通同一分类模型，按任务 6 相同口径记录精度、延迟、功耗与资源。"
            ],
            done: "FZ5D 上 DPU 跑通分类模型，并给出同模型、同口径的 DPU 与自研方案对比表。",
            refs: [
              { name: "AMD PG338：DPUCZDX8G Resource Utilization & Config", url: "https://docs.amd.com/r/en-US/pg338-dpu/Resource-Utilization", note: "核对各配置 DSP/BRAM/URAM 占用，避开超 64 URAM 配置" },
              { name: "AMD Vitis AI 3.5 版本兼容表与系统集成指南", url: "https://xilinx.github.io/Vitis-AI/3.5/html/docs/workflow-system-integration.html", note: "锁定工具链、内核与 VART 版本" },
              { name: "KV260 Smart Camera 硬件架构参考", url: "https://xilinx.github.io/kria-apps-docs/kv260/2021.1/build/html/docs/smartcamera/docs/hw_arch_accel.html", note: "同芯片 XCZU5EV 上混合存储版 B3136 与时钟设计参考" }
            ],
            lab: "s6/06_dpu_baseline"
          }
        }
      ],
      deliverable: "一份口径完整的分类部署报告：包含标准 QDQ 导出与逐层 golden、hls4ml/FINN 练习总结、自研加速器在 FZ5D 上的分段延迟（含稠密与 2:4 稀疏对比）及整板能效（FPS/W）；若完成选做 DPU，附同模型横向对比表。",
      venue: "在具备明确的软硬件协同设计（如稀疏/低比特数据流）和公平基线对比后，可作为第一篇论文方向：投 FPGA 或 DATE（B 类），故事充分可冲 DAC（A 类），后续扩展投 TCAD。",
      aiSave: 30,
      harness: {
        self: ["自研加速器的架构扩展与主机/PL 瓶颈定位", "逐层误差定位时的根因判断：问题出在量化、打包还是硬件"],
        ai: ["ORT QDQ 量化脚本、weights.bin / manifest.json 打包与逐层 golden 比对框架", "hls4ml / FINN 环境搭建与批处理脚本", "实验结果 CSV 汇总与图表生成"],
        skip: ["自己研究新量化算法（前期用标准静态 PTQ，待量化同学成果到达后再替换）", "从零手写 ONNX 二进制解析器"]
      },
      resources: [
        { name: "ONNX Runtime Quantization 文档", url: "https://onnxruntime.ai/docs/performance/model-optimizations/quantization.html", note: "静态 QDQ 量化、对称配置与逐层调试" },
        { name: "hls4ml 官方文档", url: "https://fastmachinelearning.org/hls4ml/intro/setup.html", note: "模型转 Vitis HLS 工程" },
        { name: "FINN 官方文档", url: "https://finn.readthedocs.io/en/latest/getting_started.html", note: "低比特数据流编译器与 CNV 示例" },
        { name: "Umuroglu et al., FINN, FPGA 2017", url: "https://arxiv.org/abs/1612.07119", note: "数据流架构代表论文" },
        { name: "AMD PG338：DPUCZDX8G 产品手册", url: "https://docs.amd.com/r/en-US/pg338-dpu/Configure-DPUCZDX8G-Parameters", note: "DPU 资源表、URAM 限制与集成流程" },
        { name: "AMD UG1414：Vitis AI 支持算子与分图说明", url: "https://docs.amd.com/r/3.5-English/ug1414-vitis-ai/Supported-Operators-and-DPU-Limitations", note: "做 DPU 选做基线时参考" }
      ],
      pitfalls: [
        "跳过逐层 golden 比对直接跑整网，出错后难以定位原因。",
        "拿 MNIST MLP、CIFAR-10 CNV、ResNet-18、ResNet-50 四个不同模型硬拼同模型对比表。",
        "盲配全 URAM 版 DPU B4096 导致超出 64 URAM，或在 6.18 镜像中混装 Vitis AI 3.5 的 6.1 驱动。",
        "只优化 PL 算子而忽略主机侧量化和打包，导致整帧耗时绝大部分停留在 ARM 侧。"
      ],
      questions: [
        "规划第一篇论文或工程目标时，确认 DPU 是仅作基线对比，还是最终系统方案的一部分。"
      ]
    },

    // ==================== S7 ====================
    {
      id: "s7",
      short: "检测与分割",
      title: "检测与分割模型",
      hours: 160,
      domain: "board",
      layers: ["算子", "运行时"],
      goal: "将自研加速器从分类扩展到目标检测与语义分割，并在 FZ5D 上按“单图 → 录制流 → USB UVC 实时流”分步验收，掌握软硬件划分与活跃内存带宽规划。",
      why: "检测增加了大分辨率输入、多分支拼接（concat）、上采样（Resize）与复杂后处理；语义分割则引入编码器-解码器和高分辨率跳跃连接，对片上存储和 DDR 带宽提出更高要求。这一阶段重点训练系统级软硬件划分与多线程流水设计。",
      reading: [
        { level: "必读", name: "Ultralytics YOLO 官方文档（Export 与端到端无 NMS 检测）", url: "https://docs.ultralytics.com/zh/guides/end2end-detection", zh: true, scope: "Export 模式参数、anchor-free 与 end2end 检测头结构说明", focus: "锁定检测模型导出 opset、输入尺寸与后处理解码公式前必读，避免混淆不同代际 YOLO 检测头。" },
        { level: "必读", name: "Ronneberger 等《U-Net: Convolutional Networks for Biomedical Image Segmentation》（MICCAI 2015）", url: "https://arxiv.org/abs/1505.04597", scope: "第 2 节（网络结构与跳跃连接）", focus: "分析编码器-解码器结构中各级跳跃连接的生命周期与片上/DDR 活跃内存需求。" },
        { level: "必读", name: "ONNX Resize 算子规范", url: "https://onnx.ai/onnx/operators/onnx__Resize.html", scope: "coordinate_transformation_mode、mode、nearest_mode", focus: "实现上采样算子前核对坐标映射与定点舍入规则，防止因对齐不一致导致 mAP/mIoU 下滑。" },
        { level: "必读", name: "Linux Kernel Docs：V4L2 Video Capture API", url: "https://docs.kernel.org/userspace-api/media/v4l/capture.c.html", scope: "Streaming I/O 与官方 capture.c 参考程序", focus: "用于开发 FZ5D 的 USB UVC 摄像头采集程序与有界帧队列流水。" },
        { level: "按需查阅", name: "Chen 等《DeepLabv3+》（ECCV 2018）", url: "https://arxiv.org/abs/1802.02611", scope: "第 3 节（空洞卷积与 ASPP 解码器）", focus: "扩展空洞卷积硬件算子、分析非连续步长访存模式时查阅。" },
        { level: "按需查阅", name: "COCO 官方评估器（cocoeval.py）与 KV260 Smart Camera 架构", url: "https://github.com/cocodataset/cocoapi/blob/master/PythonAPI/pycocotools/cocoeval.py", scope: "COCO mAP 计算口径；KV260 视频采集-推理-显示流水划分", focus: "统一检测评测口径并参考多阶段视频流系统的软硬件分工。" }
      ],
      concepts: [
        "轻量检测结构与检测头：YOLOv5 / YOLOv8 / YOLO26 的上采样、concat、多尺度输出及 NMS / 端到端后处理差异。",
        "跳跃连接活跃集（Live Set）：依据张量最后消费点判断是否超出 FZ5D 2.88 MiB 片上存储。",
        "上采样与特殊卷积：最近邻/双线性插值（ONNX Resize 对齐规则）、stride-2 卷积、转置卷积与空洞卷积。",
        "软硬件流水：采集预处理、FPGA 推理与 C++ 后处理通过有界队列重叠执行，避免积压与掉帧。",
        "FZ5D 视频通路：主线走 J9/J10 USB UVC（V4L2）与文件/网络/J6 miniDP 分步验收；J22 ADV7619 PL HDMI-in 列为高阶扩展。",
        "量化敏感度与评测指标：检测关注 COCO mAP，分割关注 mIoU（固定 ignore label 与 mask resize 口径），边缘细节对 INT8 较为敏感。"
      ],
      tasks: [
        {
          id: "det-profile",
          code: "S7-01",
          t: "锁定轻量检测模型（如 YOLOv8n / YOLO26n）与导出规格，统计逐层计算量，并用 ONNX CPU 跑通 letterbox 与后处理框级 golden",
          frag: true,
          board: false,
          kind: "analysis",
          how: {
            why: "先把输入尺寸、opset、后处理解码和坐标还原固定在 CPU 参考中，上板后若检测框偏移，便能快速判断问题在预处理还是加速器。",
            steps: [
              "锁定单一轻量检测模型、权重哈希、固定输入分辨率与 ONNX 导出选项（明确是否含 NMS / end2end），导出 ONNX 模型。",
              "复用 S4 的统计方式列出每层 MAC、激活大小与算子类型，标注哪些层卸载给自研加速器、哪些留在 ARM。",
              "编写 C++/Python CPU 参考程序：完成 letterbox 缩放、ONNX CPU 推理、框解码/NMS 与原图坐标还原，在固定测试图与小批 COCO 验证样本上导出框级 golden 与基准 mAP。"
            ],
            done: "整理出模型算子统计清单、可复现的框级 golden JSON 与 CPU 基准指标。",
            refs: [
              { name: "Ultralytics Export 模式文档", url: "https://docs.ultralytics.com/modes/export", note: "锁定 opset、imgsz 与导出结构" },
              { name: "Ultralytics 中文：端到端无 NMS 检测指南", url: "https://docs.ultralytics.com/zh/guides/end2end-detection", note: "对比端到端导出与传统 NMS 后处理" },
              { name: "COCO 官方评估器（cocoeval.py）", url: "https://github.com/cocodataset/cocoapi/blob/master/PythonAPI/pycocotools/cocoeval.py", note: "规范 mAP 评测口径" }
            ],
            lab: "s7/01_det_profile"
          }
        },
        {
          id: "det-ops",
          code: "S7-02",
          t: "扩展自研加速器支持检测所需新算子：stride-2 卷积、Resize 上采样与 concat，逐算子完成仿真/cosim 验证",
          board: false,
          how: {
            why: "检测网络比分类多出下采样、特征金字塔上采样和通道拼接。先用最小单元测试验证好边界条件和尺度对齐，再接入整网。",
            steps: [
              "分别为 stride-2 卷积、Resize（明确最近邻或双线性坐标对齐与定点舍入）与 concat（含多分支 scale 不一致时的重定量化对齐）设计单元测试。",
              "在 HLS/RTL 中实现并跑通 csim/cosim，核对奇数尺寸下采样、Resize 边缘像素与 concat 通道拼接零误差。",
              "评估新增算子对 FZ5D LUT/DSP/BRAM 与 250 MHz 时序的影响。"
            ],
            done: "三个新算子均通过边界用例 cosim，附资源与延迟增量报告。",
            refs: [
              { name: "ONNX Resize 算子规范", url: "https://onnx.ai/onnx/operators/onnx__Resize.html", note: "核对 coordinate_transformation_mode 与 nearest_mode" }
            ],
            lab: "s7/02_det_ops"
          }
        },
        {
          id: "unet-mem",
          code: "S7-03",
          t: "分析轻量 U-Net 跳跃连接的活跃内存（Live Set）与 DDR 流量，并实现分割所需的上采样/空洞卷积算子",
          frag: true,
          board: false,
          how: {
            why: "定量算出 U-Net 哪几级跳跃连接能留在 FZ5D 片上、哪几级必须写回 DDR，可在设计初期规避严重的带宽瓶颈。",
            steps: [
              "选定固定输入分辨率（如 128×128、256×256、512×512）的轻量 U-Net，编写 Python 脚本按执行序计算每一步的活跃张量总字节。",
              "对照 FZ5D 2.88 MiB 片上存储上限，给出清晰的片上/DDR 分区表并估算整网 DDR 搬运总量。",
              "用 HLS 实现并验证轻量 U-Net 所需的上采样算子，再补充空洞卷积（DeepLabv3+ 风格）对比访存模式与 II。"
            ],
            done: "产出 U-Net 活跃内存分析表与片上/DDR 划分方案，上采样与空洞卷积算子通过 cosim。",
            refs: [
              { name: "Ronneberger et al., U-Net, MICCAI 2015", url: "https://arxiv.org/abs/1505.04597", note: "编码器-解码器与跳跃连接原型" },
              { name: "Chen et al., DeepLabv3+, ECCV 2018", url: "https://arxiv.org/abs/1802.02611", note: "空洞卷积与轻量解码器" }
            ],
            lab: "s7/03_unet_mem_ops"
          }
        },
        {
          id: "det-board",
          code: "S7-04",
          t: "在 FZ5D 板上跑通单张图片检测（Backbone 走自研加速器、后处理放 C++ ARM 端），核对框坐标并输出延迟分解",
          board: true,
          how: {
            why: "先用静态图片把检测推理链在 FZ5D 上跑通，验证框坐标与精度，再切入实时视频流。",
            steps: [
              "明确 CPU/PL 子图放置清单（先用单子图联调，再扩展至完整 Backbone 卸载，Neck/Head 按算子支持情况逐步迁移）。",
              "用 C++ 实现预处理（letterbox）与后处理（框解码/NMS/坐标还原），避免留在慢速 Python 循环中。",
              "在 FZ5D 板上输入任务 1 的固定测试图，核对输出框的坐标、类别与置信度与 CPU golden 一致，记录预处理、加速器推理与后处理三段耗时。"
            ],
            done: "FZ5D 单图检测结果与 golden 框级对齐，给出分段延迟与验证集 mAP 损失。",
            lab: "s7/04_fz5d_detect"
          }
        },
        {
          id: "uvc-stream",
          code: "S7-05",
          t: "分步验证 FZ5D 实时视频检测：先用录制视频测有界队列与三段流水，再接 USB UVC 摄像头测端到端延迟、FPS 与掉帧率",
          board: true,
          how: {
            why: "把采集、推理与显示解耦，即便现场没有兼容的 DP 显示器，也能通过录制流、USB 摄像头与结果落盘完成严格的实时系统验收。",
            steps: [
              "用固定分辨率的录制视频（如 MJPEG）离线回放，搭建“采集预处理 → FPGA 推理 → 后处理画框”三段异步有界队列（队列满时丢旧保新防止延迟累积），为每帧记录各阶段单调时间戳。",
              "将普通 USB UVC 摄像头接入 FZ5D 的 J9/J10 USB 3.0 口，用 v4l2-ctl 检查像素格式与帧率，跑通连续 300 帧以上实时检测。",
              "统计端到端 P50/P95 延迟、稳态 FPS、排队时间与掉帧率；若有原生 DP 显示器或已验证的主动转接器，可再接入 J6 miniDP 实时显示。"
            ],
            done: "录制流与真实 USB UVC 流均稳定跑通，给出 P50/P95 延迟分解、FPS 与掉帧统计。",
            refs: [
              { name: "Linux Kernel Docs：V4L2 Video Capture Example", url: "https://docs.kernel.org/userspace-api/media/v4l/capture.c.html", note: "标准 V4L2 内存映射采集参考代码" }
            ],
            lab: "s7/05_uvc_realtime"
          }
        },
        {
          id: "seg-board",
          code: "S7-06",
          t: "在 FZ5D 上部署轻量语义分割模型（小型 U-Net），用 C++ 实现 argmax 与上色，测 mIoU、FPS 与 DDR 带宽占用",
          board: true,
          how: {
            why: "高分辨率分割图的逐像素 argmax 和调色板着色在 Python 中耗时往往超过推理本身；将其放到 C++ 并核对跳连带宽，才能测出真实的端到端性能。",
            steps: [
              "将任务 3 分析好的轻量 U-Net 按 S6 的 QDQ 流程量化导出，确认 INT8 相对 FP32 的 mIoU 损失可控（固定类别、ignore label 与输出尺寸口径）。",
              "在 FZ5D 板上部署推理，后处理的逐像素 argmax 与伪彩色叠加全部用 C++/NEON 实现。",
              "记录延迟分解（预处理 / 编码器 / 解码器 / 后处理）、实测 mIoU 与 FPS，并与任务 3 估算的 DDR 流量对照。"
            ],
            done: "FZ5D 板上输出分割结果图与规范评测表（mIoU、FPS、延迟分解与 DDR 流量核对）。",
            lab: "s7/06_fz5d_seg"
          }
        },
        {
          id: "inst-seg",
          code: "S7-07",
          t: "选做：部署 YOLOv8n-seg 实例分割，比较 mask 原型合成放 ARM 与放 FPGA 的延迟及数据搬运代价",
          board: true,
          opt: true,
          how: {
            why: "实例分割多出 mask 原型特征图与目标系数的矩阵乘，适合用来定量评估软硬件划分的边界收益。",
            steps: [
              "导出 YOLOv8n-seg，拆解出原型特征图（protos）与每目标系数（coeffs）的矩阵乘、crop 与插值阈值流程。",
              "分别实现 ARM NEON 版与 FPGA 卸载版 mask 合成，在不同目标数（如 5/20/50 个框）下比较计算节省与 CPU↔PL 传输开销的净收益。"
            ],
            done: "给出不同目标数下 ARM 与 FPGA 执行 mask 合成的耗时对比表与划分建议。",
            lab: "s7/07_inst_seg"
          }
        },
        {
          id: "dpu-yolo",
          code: "S7-08",
          t: "选做：若已完成 S6 DPU 平台，在 FZ5D DPU 上运行 Vitis AI Model Zoo 对应检测模型作为基线对照",
          board: true,
          opt: true,
          how: {
            why: "在同一硬件平台上拿到厂商成熟栈的检测基线，便于项目或论文横向比较。",
            steps: [
              "从与 Vitis AI 3.5 版本对应的 Model Zoo 选取目标检测模型，编译生成匹配 FZ5D DPU fingerprint 的 .xmodel。",
              "按与自研检测相同的预处理、后处理与功耗口径测出 FPS、mAP 与 FPS/W。"
            ],
            done: "产出同口径的 DPU 与自研检测对比表。",
            lab: "s7/08_dpu_yolo"
          }
        }
      ],
      deliverable: "FZ5D 实时目标检测 demo（含录制流与 USB UVC 的 P50/P95 延迟分解、mAP）与轻量语义分割 demo（含 mIoU、延迟分解与跳跃连接 DDR 带宽分析）。",
      venue: "检测与分割的软硬件划分、跳跃连接带宽优化与实时流水：DAC、ICCAD、DATE、FPGA；完整端侧实时视觉系统也可考虑 MobiCom、UbiComp。",
      aiSave: 30,
      harness: {
        self: ["软硬件子图划分决策", "新算子（Resize / stride-2 / 空洞卷积）的硬件结构与跳跃连接带宽结论"],
        ai: ["预处理与后处理（letterbox、框解码、NMS、C++ argmax 与上色）实现", "V4L2 USB 摄像头采集、有界队列与时间戳统计代码", "COCO mAP 与语义分割 mIoU 评测脚本"],
        skip: ["从头训练检测或分割模型（直接使用公开预训练权重）"]
      },
      resources: [
        { name: "Ultralytics YOLO 导出与端到端检测文档", url: "https://docs.ultralytics.com/zh/guides/end2end-detection", zh: true, note: "锁定导出 opset、分辨率与无 NMS 选项" },
        { name: "ONNX Resize 算子规范", url: "https://onnx.ai/onnx/operators/onnx__Resize.html", note: "上采样坐标对齐与舍入定义" },
        { name: "Linux V4L2 Capture 参考实现", url: "https://docs.kernel.org/userspace-api/media/v4l/capture.c.html", note: "USB UVC 摄像头零依赖采集参考" },
        { name: "KV260 Smart Camera 加速应用架构", url: "https://xilinx.github.io/kria-apps-docs/kv260/2021.1/build/html/docs/smartcamera/docs/hw_arch_accel.html", note: "参考其视频通路与软硬件流水设计（不可直接刷 FZ5D）" },
        { name: "Ronneberger et al., U-Net, MICCAI 2015", url: "https://arxiv.org/abs/1505.04597", note: "跳跃连接与编码器-解码器原型" },
        { name: "Chen et al., DeepLabv3+, ECCV 2018", url: "https://arxiv.org/abs/1802.02611", note: "空洞卷积与多尺度语义分割" }
      ],
      pitfalls: [
        "只优化推理算子，结果大量时间耗在 Python 图像缩放、NMS 或逐像素分割上色上。",
        "未固定 Resize 对齐模式或 letterbox 坐标还原规则，导致 mAP/mIoU 明显下降。",
        "忽略 U-Net 跳跃连接的高分辨率活跃内存，造成 DDR 反复读写拖慢整网吞吐。",
        "把摄像头、推理与 miniDP 显示绑在一起联调，一旦遇到转接线 AUX 超时便阻塞全部进度。"
      ],
      questions: [
        "实验室项目更偏重语义分割（逐像素分类）还是实例分割（区分个体）？目标输入分辨率与帧率要求是多少？"
      ]
    },

    // ==================== S8 ====================
    {
      id: "s8",
      short: "Transformer 与多模态",
      title: "Transformer 与多模态",
      hours: 160,
      domain: "board",
      layers: ["算子"],
      goal: "掌握 Transformer 非线性算子与动态自注意力的硬件实现，在 FZ5D 上部署 ViT-Tiny 与双编码器 CLIP 图像编码器，并补齐通往 S9 现代 LLM 的 Decoder 算子基础。",
      why: "从 CNN 过渡到 Transformer，计算主体转为大矩阵乘，同时新增 softmax、LayerNorm、GELU 与动态 QKᵀ 四类硬件难点。先把它们在轻量视觉模型上逐一验证，S9 进入大语言模型时就能集中精力解决带宽与 KV Cache 问题。",
      reading: [
        { level: "必读", name: "Dosovitskiy 等《An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale》（ViT, ICLR 2021）", url: "https://arxiv.org/abs/2010.11929", scope: "第 3 节（Method 与模型规格表）", focus: "核对 Patch Embedding、位置编码、CLS token 以及 224×224 输入对应的 197-token 维度流。" },
        { level: "必读", name: "Kim 等《I-BERT: Integer-only BERT Quantization》（ICML 2021）", url: "https://proceedings.mlr.press/v139/kim21d.html", scope: "第 3 节（GELU、Softmax 与 LayerNorm 的整数多项式近似）", focus: "学习如何在不引入浮点 exp/sqrt 的前提下实现高精度、低资源的非线性硬件算子。" },
        { level: "必读", name: "Radford 等《Learning Transferable Visual Models From Natural Language Supervision》（CLIP, ICML 2021）", url: "https://arxiv.org/abs/2103.00020", scope: "第 2 节（双编码器结构与零样本图文检索）", focus: "区分双编码器 CLIP 与生成式 VLM 的架构差异，明确 S8 图像编码器的部署范围。" },
        { level: "必读", name: "Ainslie 等《GQA》（EMNLP 2023）与 Qwen2.5 技术报告 / 0.5B config.json", url: "https://arxiv.org/abs/2305.13245", scope: "GQA 分组查询注意力结构；Qwen2.5 的 RMSNorm、RoPE、SwiGLU 与层配置", focus: "提前衔接 S9 现代自回归 LLM，理清其与 ViT 在归一化、位置编码与注意力上的差别。" },
        { level: "按需查阅", name: "Touvron 等《DeiT》（ICML 2021）与 Dao 等《FlashAttention》（NeurIPS 2022）", url: "https://arxiv.org/abs/2205.14135", scope: "DeiT-Tiny 蒸馏 token 结构；FlashAttention 在线 softmax 分块算法", focus: "分别用于核对 DeiT-Tiny 部署细节与借鉴分块在线归一化减少 T² 注意力缓存。" },
        { level: "进阶", name: "Dong 等《HeatViT: Hardware-Efficient Adaptive Token Pruning for Vision Transformers》（HPCA 2023）", url: "https://arxiv.org/abs/2211.08110", scope: "第 3–4 节（FPGA 上 ViT token 剪枝硬件架构）", focus: "有意在 ViT 软硬件协同方向做论文研究时精读。" }
      ],
      concepts: [
        "自注意力计算图：QKV 投影、QKᵀ、scaled softmax、乘 V 与输出投影，张量布局 B×H×T×D。",
        "非线性算子硬件化：查表、分段线性与 I-BERT 整数多项式近似，明确数值精度与异常保护。",
        "归约与缓存：LayerNorm 与 Softmax 需整行归约，涉及两遍扫描或在线归一化（FlashAttention 思路）。",
        "动态矩阵乘：QKᵀ 与 PV 均为动态激活相乘，片上排布与固定权重 GEMM 不同。",
        "双编码器 CLIP 与生成式 VLM：明确区分图文检索双塔和视觉-语言生成模型。",
        "现代 Decoder 算子：RMSNorm、RoPE、SwiGLU 与因果 GQA，直接衔接 S9。"
      ],
      tasks: [
        {
          id: "nonlinear",
          code: "S8-01",
          t: "用 Vitis HLS 实现定点版 softmax、LayerNorm 与 GELU（含极值/零方差/全遮挡保护），做误差扫描并过 cosim",
          board: false,
          how: {
            why: "先把三个独立非线性算子的数值精度、异常边界和资源占用测清楚，再拼入完整 Transformer 网络。",
            steps: [
              "固定各算子的定点格式（如 ap_fixed）与异常保护规则：softmax 做 x − max(x) 并处理全遮挡；LayerNorm 固定高精度 epsilon 并保护零方差；GELU 明确对齐 exact 或 tanh 版本。",
              "先用 Python 扫描查表点数、分段区间与位宽，统计最大绝对误差、MAE 与 RMSE，选出精度和资源均衡的方案。",
              "用 Vitis HLS 2023.1 实现三个算子，在 xczu5ev-sfvc784-1-i / 4 ns 下跑通 csim、csynth 与 cosim，记录 LUT/FF/DSP/BRAM 与延迟。"
            ],
            done: "三个定点算子均通过含极值与全遮挡用例的 cosim，整理出误差扫描表与 HLS 资源/延迟表。",
            refs: [
              { name: "Kim et al., I-BERT: Integer-only BERT Quantization, ICML 2021", url: "https://proceedings.mlr.press/v139/kim21d.html", note: "全整数化 softmax / GELU / LayerNorm 算法细节" }
            ],
            lab: "s8/01_fixed_nonlinear"
          }
        },
        {
          id: "mha",
          code: "S8-02",
          t: "实现小规模定点多头自注意力模块（QKᵀ → scaled softmax → PV，支持 mask），在 cosim 中验证并评估开销",
          board: false,
          how: {
            why: "把动态矩阵乘、缩放、mask 与定点 softmax 拼成完整多头注意力核，直观体会动态矩阵排布与 T² 片上缓存开销。",
            steps: [
              "先实现单头小尺寸（如 T = 8 或 16，D = 4 或 16）的 QKᵀ → scaled softmax → PV，核对与 PyTorch 浮点参考的误差。",
              "扩展至多头并支持 padding 与因果 mask，测试非整除 tile、变长序列与下游反压。",
              "运行 csim、csynth 与 cosim，记录注意力矩阵片上存储占用及 QKᵀ、softmax、PV 三段周期占比。"
            ],
            done: "多头注意力模块通过含 mask 与反压的 cosim，能说明序列长度 T 翻倍时片上存储与周期的增长规律。",
            refs: [
              { name: "Dao et al., FlashAttention, NeurIPS 2022", url: "https://arxiv.org/abs/2205.14135", note: "通过在线归一化避免物化完整 T×T 注意力矩阵" }
            ],
            lab: "s8/02_mha_block"
          }
        },
        {
          id: "vit-block",
          code: "S8-03",
          t: "先核对单个 Transformer Block 的逐节点 golden，再将 DeiT-Tiny / ViT-Tiny 部署到 FZ5D，与 S6 的 CNN 同口径对比效率",
          board: true,
          how: {
            why: "完成从单算子到完整视觉 Transformer 的跨越，并在同一 FZ5D 板上对比 ViT 与 CNN 在延迟、算子占比和能效上的实际表现。",
            steps: [
              "锁定 DeiT-Tiny 或 ViT-Tiny 的权重与输入（224×224，197 token，distilled 版注明 198 token），先完成单层 Block 全部节点的逐项 golden 核对。",
              "跑通 Patch Embedding、位置编码、12 层 Block 与分类头在 FZ5D 上的端到端推理，记录精确的 CPU/PL 卸载比例与精度变化。",
              "在相同测试集、batch = 1 与功耗口径下，与 S6 的 CNN 对比延迟和 FPS/W，并拆分线性层与非线性算子的耗时占比。"
            ],
            done: "DeiT-Tiny / ViT-Tiny 在 FZ5D 板上跑通，给出各算子延迟占比及与 S6 CNN 的同口径对比。",
            refs: [
              { name: "Dosovitskiy et al., ViT, ICLR 2021", url: "https://arxiv.org/abs/2010.11929", note: "视觉 Transformer 原文（重点看第 3 节）" },
              { name: "Touvron et al., DeiT, ICML 2021", url: "https://proceedings.mlr.press/v139/touvron21a.html", note: "轻量视觉 Transformer 与蒸馏 token 结构" }
            ],
            lab: "s8/03_vit_deit"
          }
        },
        {
          id: "clip",
          code: "S8-04",
          t: "将双编码器 CLIP 图像编码器部署到 FZ5D（文本侧放 CPU），验证图像归一化 embedding 与图文余弦相似度检索",
          board: true,
          how: {
            why: "把视觉 Transformer 加速器接入多模态图文检索任务，熟悉双塔架构的端到端工程组织方式。",
            steps: [
              "选用轻量 CLIP 视觉分支（如 ViT-B/32 或 MobileCLIP/TinyCLIP 变体），先在 CPU 上离线预计算一组文本标签的 L2 归一化 embedding。",
              "在 FZ5D 上运行图像编码器，核对图像预处理、最终投影层及 L2 归一化向量与浮点参考的余弦相似度（目标 > 0.98）。",
              "用实测图片完成零样本图文检索，记录图像编码延迟与检索 Top-1 一致率。"
            ],
            done: "FZ5D 上跑通 CLIP 图像编码与图文余弦相似度检索，embedding 与参考高度对齐并附延迟统计。",
            refs: [
              { name: "Radford et al., CLIP, ICML 2021", url: "https://arxiv.org/abs/2103.00020", note: "双编码器对比学习多模态架构原文" }
            ],
            lab: "s8/04_clip_encoder"
          }
        },
        {
          id: "decoder-bridge",
          code: "S8-05",
          t: "S9 预备练习：用纯 NumPy 实现并单元测试 RMSNorm、RoPE、SwiGLU 与带因果 Mask 的 GQA",
          frag: true,
          board: false,
          kind: "analysis",
          how: {
            why: "提前把现代 LLM 的四个核心新算子用简洁 NumPy 写清楚并验证通过，进入 S9 时即可直接关注带宽与系统设计。",
            steps: [
              "分别用 NumPy 实现 RMSNorm、RoPE（半维旋转与复数形式对照）、SwiGLU 与带因果 mask 的 GQA（如 14 个 Q 头共享 2 个 KV 头，对应 Qwen2.5-0.5B 配置）。",
              "与 PyTorch 或 Hugging Face 参考实现逐项比对，确认误差在浮点容差（1e-5）以内，记录各算子形状与 KV 维度变化。"
            ],
            done: "四个 Decoder 算子全部通过单元测试，熟悉 Qwen2.5-0.5B 的真实层维度与 GQA 配比。",
            refs: [
              { name: "Qwen2.5 技术报告与 0.5B config.json", url: "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct/blob/main/config.json", note: "核对真实层数、隐藏维、Q/KV 头数与词表大小" },
              { name: "Ainslie et al., GQA, EMNLP 2023", url: "https://arxiv.org/abs/2305.13245", note: "分组查询注意力降低 KV 带宽的原理" }
            ],
            lab: "s8/05_decoder_bridge"
          }
        }
      ],
      deliverable: "定点非线性算子与多头注意力 HLS 验证报告、FZ5D 板上运行的 ViT-Tiny（附各算子耗时占比与 S6 CNN 对比）与 CLIP 图像编码检索 demo，以及通过单测的 Decoder 四算子预备代码。",
      venue: "非线性算子整数近似、ViT 数据流与 token 剪枝（扩展参考 HeatViT）：DAC、ICCAD、FPGA；含硬件感知量化/剪枝算法创新时可考虑 NeurIPS、CVPR。",
      aiSave: 20,
      harness: {
        self: ["softmax / LayerNorm / GELU 的定点近似方案与异常保护设计", "多头注意力数据流与片上排布决策"],
        ai: ["定点近似误差扫描脚本", "从 Hugging Face 导出单 Block 与整网逐层 golden 的脚本", "CLIP 文本侧 CPU 编码与图文检索外壳代码"],
        skip: ["手写 BPE tokenizer 和 Hugging Face 权重加载底层代码"]
      },
      resources: [
        { name: "Kim et al., I-BERT: Integer-only BERT Quantization, ICML 2021", url: "https://proceedings.mlr.press/v139/kim21d.html", note: "整数化 softmax / GELU / LayerNorm 的经典方案" },
        { name: "Dosovitskiy et al., ViT, ICLR 2021", url: "https://arxiv.org/abs/2010.11929", note: "视觉 Transformer 原文" },
        { name: "Touvron et al., DeiT, ICML 2021", url: "https://proceedings.mlr.press/v139/touvron21a.html", note: "轻量 ViT 基准" },
        { name: "Radford et al., CLIP, ICML 2021", url: "https://arxiv.org/abs/2103.00020", note: "图文双编码器原文" },
        { name: "Dong et al., HeatViT, HPCA 2023", url: "https://arxiv.org/abs/2211.08110", note: "FPGA 上的 ViT token 剪枝加速（进阶扩展阅读）" }
      ],
      pitfalls: [
        "在 FPGA 中直接用浮点 exp/sqrt 实现 softmax 和 LayerNorm，资源开销急剧增加。",
        "遗漏全遮挡 softmax（分母为 0）和零方差 LayerNorm 保护，导致真实样本产生 NaN。",
        "忽略注意力矩阵随序列长度平方（T²）增长的片上缓存需求。",
        "将双编码器 CLIP 与生成式 VLM 混在一起，导致工程范围过大。"
      ],
      questions: []
    },

    // ==================== S9 ====================
    {
      id: "s9",
      short: "大语言模型",
      title: "大语言模型",
      hours: 200,
      domain: "board",
      layers: ["运行时", "算子"],
      goal: "在 FZ5D（8 GB PS DDR4）上打通小参数 LLM（0.35B–0.5B INT4）的 ARM + PL 协同推理，按双 HP 口与 PS DDR 两级带宽上限量化分析瓶颈，并具备向 1.5B/7B 扩展的系统视野。",
      why: "LLM 解码每生成一个 token 都要把全部模型权重从 DDR 读一遍，算术强度很低，是典型的内存带宽受限任务。低比特量化（INT4 / Q4_0）和稀疏权重直接减少搬运字节数，这正是 FPGA 端侧加速的核心着力点。",
      reading: [
        { level: "必读", name: "Hummingbird: A Smaller and Faster LLM Accelerator on Embedded FPGA（2025）", url: "https://arxiv.org/abs/2507.03308", scope: "第 II-C、III、V 节（GEMV 架构、ZynqMP 内存控制器端口仲裁与测量口径）", focus: "直接对应同代 ZynqMP 内存控制器，重点学习如何通过多 HP 端口与对齐访问把带宽利用率推至 90% 以上。" },
        { level: "必读", name: "Li 等《Pushing up to the Limit of Memory Bandwidth and Capacity Utilization for Efficient LLM Decoding on Embedded FPGA》（DATE 2025）", url: "https://arxiv.org/abs/2502.10659", scope: "第 III、VII 节（低比特打包与 7B 内存布局）", focus: "同为 19.2 GB/s DDR4 平台运行 7B INT4 达 4.9 tok/s 的实测参考，对照理解容量与带宽边界。" },
        { level: "必读", name: "GGUF 文件格式规范与 llama.cpp `ggml-common.h`", url: "https://github.com/ggml-org/ggml/blob/master/docs/gguf.md", scope: "GGUF 张量描述符；ggml-common.h 中 block_q4_0 与 block_q8_0 结构体", focus: "核算每 token 真实权重读取字节（每 32 权重 18 B）与编写硬件在线反量化电路前必读。" },
        { level: "必读", name: "Zeng 等《FlightLLM: Evaluating Large Language Models on FPGAs with Complete Mapping Flow》（FPGA 2024）", url: "https://arxiv.org/abs/2401.03868", scope: "第 3–4 节（稀疏与混合精度解码数据流）", focus: "学习如何在带宽受限的解码阶段把低比特与稀疏收益落到硬件访存中。" },
        { level: "按需查阅", name: "Chen 等《Understanding the Potential of FPGA-Based Spatial Acceleration for LLM Inference》（ACM TRETS 2024）", url: "https://doi.org/10.1145/3656177", scope: "第 2–4 节（Prefill 与 Decode 性能建模）", focus: "系统完善 LLM 的算力墙与带宽墙分析框架。" },
        { level: "按需查阅", name: "Qwen2.5-0.5B / 1.5B / 7B 官方配置与 GGUF 仓库", url: "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/tree/main", scope: "config.json（词表大小、KV 头数、FFN 维度）与官方量化文件清单", focus: "核对迁移到 Qwen2.5 时的真实维度上限（如 151,936 词表、hidden 896、7B FFN K = 18,944）与内存需求。" },
        { level: "进阶", name: "Hong 等《DFX》（MICRO 2022）与 Cornell Allo 加速器设计语言", url: "https://github.com/cornell-zhang/allo", scope: "DFX 多 FPGA 并行架构；Allo 教程首页", focus: "后续向 HBM 加速卡、多 FPGA 或新型硬件编译语言拓展时阅读。" }
      ],
      concepts: [
        "Prefill 与 Decode：前者为 GEMM 算力受限（看 FZ5D 1,248 DSP），后者为 GEMV 带宽受限（看 HP 口与 PS DDR）。",
        "两级带宽上限：区分 PS DDR4 物理上限（19.2 GB/s）与 PL HP 接口上限（双口 8.0 GB/s、四口 16.0 GB/s）。",
        "KV Cache 管理：按 GQA 头数与上下文长度精确核算容量与读写流量。",
        "分组低比特量化：GGML Q4_0（32 权重 + FP16 scale = 18 B）与 Q8_0 激活的在线反量化点积。",
        "带宽利用率度量：用 tok/s × 每步权重字节 ÷ 接口/DDR 上限，定位差距在总线仲裁、CPU 还是同步开销。",
        "ARM + PL 协同：复用 llama.cpp 作为 tokenizer、采样、KV 调度与功能参考，PL 负责高占比投影层。",
        "8 GB 高地址窗口：突破传统低 2 GiB DMA 限制，是 FZ5D 在 Linux 下挑战 7B INT4 的前提。"
      ],
      tasks: [
        {
          id: "budget",
          code: "S9-01",
          t: "编写 GGUF 张量与带宽预算脚本：精确核算 0.35B / 0.5B / 1.5B / 7B 的每步权重读取字节、KV 容量与 FZ5D 多档带宽解码上限",
          frag: true,
          board: false,
          kind: "analysis",
          how: {
            why: "在动手写硬件前先把每步字节账和内存地图算准，后续每次上板测出 tok/s 都能直接对照得出带宽利用率。",
            steps: [
              "编写 Python 脚本解析真实 GGUF 文件头或 safetensors / config.json，统计每层投影张量大小、Q4_0（18 B / 32 权重）打包字节、输出头读量与不同上下文（1K / 8K / 32K）下的 KV Cache 占用。",
              "分别按 FZ5D 的双 128-bit HP（8.0 GB/s）、四 HP（16.0 GB/s）与 PS DDR 物理上限（19.2 GB/s）计算理论解码上界，核对下方预期表。",
              "汇总 OS、CMA、权重与状态内存占用，标出哪些配置需要突破低 2 GiB DMA 寻址限制。"
            ],
            done: "生成可复现的 llm_budget.csv，准确列出各模型每 token 权重读取字节、KV 容量与多档带宽解码上限。",
            refs: [
              { name: "GGUF 文件格式规范", url: "https://github.com/ggml-org/ggml/blob/master/docs/gguf.md", note: "张量元数据与量化块布局说明" },
              { name: "Qwen2.5-0.5B-Instruct GGUF 官方仓库", url: "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/tree/main", note: "核对官方 Q4_0 / Q4_K_M / Q8_0 实际文件体积" }
            ],
            lab: "s9/01_llm_budget"
          }
        },
        {
          id: "cpu-baseline",
          code: "S9-02",
          t: "用 llama.cpp（llama-bench）在电脑和 FZ5D 四核 A53 上测出同条件 CPU 基线（固定 GGUF、线程、上下文与 A53 主频）",
          board: true,
          how: {
            why: "先在固定条件下测出 A53 CPU 基线，后续才能客观评价 FPGA 加速比，并获得随时可比对的端到端文本输出参考。",
            steps: [
              "锁定一个具体 llama.cpp 提交和模型文件（如 Qwen2.5-0.5B-Instruct Q4_0，或先用更轻量的 LFM2.5-350M Q4_0 走通流程）。",
              "先在宿主机电脑上运行固定提示词保存输出文本作为功能 golden；再交叉编译 AArch64 版本（启用 ARM NEON/dotprod）拷至 FZ5D。",
              "固定线程数（如 4 核）、上下文长度、prompt 长度与生成长度，同时确认 A53 运行频率（1.2 GHz），用 llama-bench 记录 Prefill tok/s、TTFT 与 steady-state Decode tok/s。"
            ],
            done: "整理出同条件下宿主机与 FZ5D 四核 A53 的实测基线表（Prefill / TTFT / Decode），作为后续硬件版参照。",
            lab: "s9/02_cpu_baseline"
          }
        },
        {
          id: "decoder-sim",
          code: "S9-03",
          t: "实现带 KV Cache 的单层 Causal Decoder 参考与独立 Q4_0×Q8_0 GEMV 硬件核，完成 cosim 验证",
          board: false,
          how: {
            why: "在单层与单算子粒度把 Q4_0 在线解包乘加、128-bit 突发读取和 KV Cache 增量更新全部验证通过，能省去整网联调时的大量排查时间。",
            steps: [
              "基于 S8 的四个 Decoder 算子，补齐带 KV Cache 的单层 Causal Decoder Python 参考，验证整段 prefill、分块 prefill 与逐 token 追加 KV decode 三者逐节点输出一致。",
              "用 Vitis HLS 2023.1 实现针对 Decode 的 Q4_0×Q8_0 单 token GEMV 核（144 字节 / 256 权重紧凑包，双 128-bit HP 口各负责一半输出行，支持多 outstanding burst）。",
              "运行 csim、csynth（250 MHz，WNS ≥ 0）与 xsim cosim（cosim 时注意适当缩小 staging 源码中的 m_axi depth 注解以防仿真数组过大），并在理想与限速 AXI 模型下测出单层模拟读取带宽。"
            ],
            done: "单层 Causal Decoder 参考验证通过；Q4_0 GEMV 核通过 cosim 且 250 MHz 时序收敛，拿到模拟带宽数据。",
            lab: "s9/03_decoder_layer_sim"
          }
        },
        {
          id: "rtl-cosim",
          code: "S9-04",
          t: "整模型离板联调：将 llama.cpp 的合格投影层路由至 Verilator/RTL 替身，先跑通极小或 0.35B 模型，再迁移至 Qwen2.5-0.5B",
          board: false,
          how: {
            why: "上板前先让真实 llama.cpp 经由 RTL 仿真替身跑完一次完整对话，可以提前清零权重布局（关闭原生 repack）、对齐约束、张量步长与数值误差问题。",
            steps: [
              "在 llama.cpp 中挂载自定义后端钩子，把满足对齐条件的矩阵×向量投影路由至 Verilator/RTL 仿真器，同时关闭 llama.cpp 默认原生 repack 以保持硬件打包格式。",
              "先用玩具 GPT 或 0.35B 级模型（如 LFM2.5-350M）完成整模型联调，确认固定提示词生成文本与纯 CPU golden 一致，并汇总单 token 的全部投影调用与预估 PL 周期。",
              "按相同接口迁移至 Qwen2.5-0.5B，提前核对其大词表输出头（151,936 行）、hidden 维度对齐（896→1,024）以及各层形状上限。"
            ],
            done: "真实 llama.cpp + RTL 替身整模型输出与 CPU golden 一致，整理出单 token 投影调用清单与预估 PL 耗时。",
            lab: "s9/04_rtl_cosim"
          }
        },
        {
          id: "board-v1",
          code: "S9-05a",
          t: "第一版上板：在 FZ5D 上跑通 ARM + PL（双 HP 口 250 MHz）协同 INT4 解码，实测 TTFT、Decode tok/s、CPU 占比与有效带宽",
          board: true,
          how: {
            why: "先在真机上拿到第一版输出正确、可复现的端到端成绩，建立完整的分段剖析基线。",
            steps: [
              "将通过验证的 GEMV IP 接入 FZ5D Linux-ready 平台（双 128-bit HP 口 + HPM0），250 MHz 布线 WNS ≥ 0 后导出 XSA 与比特流，编译配套 Linux DMA 驱动并预留足够 CMA arena。",
              "将交叉编译的 llama.cpp 与驱动部署到 FZ5D，先跑单层 DMA 往返，再验证整模型短提示生成文本与 CPU 参考一致。",
              "拆分记录 Prefill tok/s、TTFT、steady-state Decode tok/s、ARM 非投影算子与调度占比，以及 PL 实际权重读取带宽（对照双 HP 8.0 GB/s 上限算出利用率）。"
            ],
            done: "FZ5D 板上跑通 0.35B–0.5B INT4 完整对话，产出端到端指标、CPU/PL 耗时占比与双 HP 带宽利用率（双 HP 下 0.5B INT4 稳态参考目标 15–22 tok/s）。",
            lab: "s9/05_fz5d_llm"
          }
        },
        {
          id: "board-opt",
          code: "S9-05b",
          t: "带宽优化版：突发访存对齐、读取与计算重叠、扩配多 HP 端口并卸载高占比非线性算子，提高带宽利用率并测能效",
          board: true,
          how: {
            why: "第一版跑通后，剩余性能差距通常集中在总线利用率与 CPU 同步开销。这一步是把工程推向论文级水准的关键。",
            steps: [
              "依据任务 5 的分段数据逐项优化：对齐突发长度避免跨 4 KiB 断包、加大 outstanding 请求深度、合并小投影作业减少 ioctl 往返，并尝试扩展至 3–4 个 HP 口分析 ZynqMP 内存控制器端口仲裁。",
              "把耗时最高的 ARM 算子（如 RMSNorm、激活量化或 SwiGLU）按收益次序迁入 PL，实现权重读取与计算流水重叠。",
              "在相同提示词与功耗口径下复测 tok/s、相对 19.2 GB/s PS DDR 物理上限的带宽利用率以及 tok/J（tokens per Joule）能效。"
            ],
            done: "带宽利用率较第一版明显提高（双 HP 逼近 70–80%，或多 HP 下冲击 35–50+ tok/s），附优化前后对比与能效数据。",
            refs: [
              { name: "Hummingbird: A Smaller and Faster LLM Accelerator on Embedded FPGA (2025)", url: "https://arxiv.org/abs/2507.03308", note: "深入分析 ZynqMP 内存端口仲裁，将带宽利用率推至 90% 以上" }
            ],
            lab: "s9/05_fz5d_llm"
          }
        },
        {
          id: "sparse-llm",
          code: "S9-06",
          t: "加入稀疏权重解码，实测验证权重字节缩减能否转化为真实 Decode tok/s 提升",
          board: true,
          how: {
            why: "在带宽受限的 Decode 阶段，稀疏权重若能真正减少从 DDR 搬运的字节数，就能换来实际加速；但需检验索引与对齐开销是否抵消了节省量。",
            steps: [
              "在 Q4_0 / INT4 权重打包上叠加结构化稀疏（如 2:4 或块稀疏），先核算计入索引后的净字节压缩率与模型 PPL 变化。",
              "在硬件解码端支持按索引跳过零权重读取，在 FZ5D 上实测同模型稠密与稀疏版本的真实 Decode tok/s 与有效带宽。"
            ],
            done: "整理出 PPL 变化、净字节节省率与实测 Decode 加速比对照表，验证稀疏收益在真机上的兑现程度。",
            refs: [
              { name: "Zeng et al., FlightLLM, FPGA 2024", url: "https://arxiv.org/abs/2401.03868", note: "稀疏加混合精度 FPGA LLM 推理代表论文" }
            ],
            lab: "s9/06_sparse_llm"
          }
        },
        {
          id: "llm-7b",
          code: "S9-07",
          t: "选做挑战：在 FZ5D 8 GB 内存下设计 7B INT4 短上下文推理方案（高地址 DDR 窗口改造与多 HP 仲裁）",
          board: true,
          opt: true,
          how: {
            why: "FZ5D 的 8 GB 内存让短上下文 7B INT4 在 Linux 下具备容量条件，但需要攻克低 2 GiB 寻址墙与严格内存管理，适合作为高阶研究课题。",
            steps: [
              "用任务 1 的预算脚本核算 7B INT4（约 3.8 GiB 权重）加 Linux、短上下文 KV 与 scratch 的内存分布，确认不触发 OOM。",
              "改造硬件平台与驱动：扩宽 AXI 主口地址位宽以访问高 6 GiB 区间（DDR_HIGH），更新 64 位地址寄存器、设备树预留内存与驱动 DMA mask，同时核对 FFN K 维（如 18,944）分组上限。",
              "对照 DATE'25（Li et al. KV260 裸机 4.9 tok/s）与 Hummingbird（KV260 4.8 tok/s）的评测条件，分析 FZ5D Linux 路线下的实测速度、带宽利用率与差距原因。"
            ],
            done: "完成 7B 高地址数据通路改造与容量/带宽实测报告（理论上限约 4.8 tok/s，论文级参考 4.0–4.8 tok/s）。",
            refs: [
              { name: "Li et al., Pushing up to the Limit of Memory Bandwidth and Capacity Utilization for Efficient LLM Decoding on Embedded FPGA, DATE 2025", url: "https://arxiv.org/abs/2502.10659", note: "KV260（同 19.2 GB/s DDR4）裸机跑 Llama2-7B 4.9 tok/s（84.5% 带宽利用率）" }
            ],
            lab: "s9/07_llm_7b"
          }
        }
      ],
      deliverable: "FZ5D 端到端 LLM 推理 demo 与带宽利用率报告：包含 A53 CPU 基线、双 HP 第一版、高带宽优化版三档实测（Prefill、TTFT、Decode tok/s、带宽利用率与能效），对照下方多档上限表说明剩余差距来源。",
      venue: "嵌入式 FPGA 上的 LLM 解码优化（带宽利用率、端口仲裁、稀疏+低比特协同）：DAC、ICCAD、FPGA；有体系结构层面新见解可冲 HPCA、MICRO；期刊扩展投 TCAD、TC。",
      targets: {
        title: "FZ5D 带宽边界与预期解码速度（纯流式权重读取上界，tok/s）",
        head: ["模型与量化（真实张量核算）", "每 token 权重读量", "FP16 KV（每 token）", "双 HP 8.0 GB/s 上限", "四 HP 16.0 GB/s 上限", "PS DDR 19.2 GB/s 上限"],
        rows: [
          ["LFM2.5-350M Q4_0（独立输出头）", "190.24 MiB", "12 KiB", "40.1", "80.2", "96.3"],
          ["Qwen2.5-0.5B Q4_0（18 B/32 权重）", "264.98 MiB", "12 KiB", "28.8", "57.6", "69.1"],
          ["Qwen2.5-1.5B Q4_0", "828.04 MiB", "28 KiB", "9.2", "18.4", "22.1"],
          ["Qwen2.5-7B Q4_0（8K 总占用约 4.43 GiB）", "3,792.80 MiB", "56 KiB", "2.0", "4.0", "4.8"]
        ],
        note: "FZ5D 采用 XCZU5EV（1,248 DSP，250 MHz 下全片 INT8 理论算力 624 GOPS，32×32 阵列 512 GOPS）与 8 GB 64-bit PS DDR4-2400（物理理论上限 19.2 GB/s，无 PL 侧独立 DDR）。表中数据直接由各模型真实张量形状与 Q4_0（每 32 权重 18 B）核算得出，为仅计流式权重读取的速度上界；计入 8K 历史 KV 读取、当前 KV 写入、ARM 非投影算子与同步开销后，实测稳态速度通常为接口上限的 50–75%（如双 HP 口下 0.5B Q4_0 稳态参考 15–22 tok/s，扩配多 HP 口后可向 35–50+ tok/s 优化）。从 0.35B 迁移至 Qwen2.5 时请核对词表行数（151,936）、hidden 对齐（896→1,024）与 7B 高地址 DDR_HIGH 映射。"
      },
      aiSave: 35,
      harness: {
        self: ["decode 数据流、HP 端口与 DDR 突发访问模式设计", "带宽利用率剖析，决定下一步优先优化端口、算子还是同步开销"],
        ai: ["GGUF 字节/KV 预算脚本、llama.cpp AArch64 交叉编译与 llama-bench 自动化", "Q4_0 权重重排打包工具、Verilator 替身联调胶水代码", "tok/s、TTFT、CPU 占比与能效的自动化采集与报表脚本"],
        skip: ["自己从头写 tokenizer 和完整推理框架外壳（直接复用 llama.cpp）"]
      },
      resources: [
        { name: "Hummingbird: A Smaller and Faster LLM Accelerator on Embedded FPGA (2025)", url: "https://arxiv.org/abs/2507.03308", note: "分析 ZynqMP 内存控制器端口仲裁，带宽利用率达 93–94%，很值得精读" },
        { name: "Li et al., Efficient LLM Decoding on Embedded FPGA, DATE 2025", url: "https://arxiv.org/abs/2502.10659", note: "同代 19.2 GB/s DDR4 平台上裸机运行 Llama2-7B 达 4.9 tok/s（84.5% 利用率）" },
        { name: "llama.cpp 与 GGUF 规范", url: "https://github.com/ggml-org/llama.cpp", note: "功能 golden、A53 基线与量化布局参考" },
        { name: "Zeng et al., FlightLLM, FPGA 2024", url: "https://arxiv.org/abs/2401.03868", note: "稀疏加混合精度 FPGA LLM 推理" },
        { name: "Hong et al., DFX, MICRO 2022", url: "https://arxiv.org/abs/2209.10797", note: "多 FPGA 的 GPT 推理（拓展阅读）" },
        { name: "Chen et al., Spatial Acceleration for LLM Inference, TRETS 2024", url: "https://doi.org/10.1145/3656177", note: "LLM 在 FPGA 上的性能建模" },
        { name: "Allo（Cornell Zhang 组）", url: "https://github.com/cornell-zhang/allo", note: "配套的现代加速器设计语言" }
      ],
      pitfalls: [
        "混淆 PS DDR 物理上限（19.2 GB/s）与双 HP 端口上限（8.0 GB/s），导致设定的速度指标超出接口能力。",
        "按“参数量 × 0.5 B”粗算 INT4 读取量，忽略 Q4_0 每 32 权重的 FP16 scale（4.5 bit/权重）与词表输出头开销。",
        "只报 tok/s 而不报带宽利用率与 CPU/PL 耗时拆分，难以确定下一步优化方向。",
        "在 7B 挑战中未升级 32-bit DMA 寻址限制，导致超过低 2 GiB 区域后分配失败或访问越界。"
      ],
      questions: [
        "S9 的研究重心更倾向在 0.35B–0.5B 上做低比特与稀疏的软硬件协同，还是在 FZ5D 8 GB 上探索 7B 级高带宽极限？",
        "后续若需把解码速度再提升一个数量级，实验室是否有条件申请 HBM 加速卡（如 Alveo U55C/U280）或云 FPGA 实例？"
      ]
    }
  ],

  // 可选支线：不占主线编号，不计入总时长。task.gpu = true 表示需要 NVIDIA GPU。
  branch: {
    id: "cu",
    branch: true,
    short: "CUDA 支线",
    title: "可选支线：GPU 与 AI infra 衔接",
    hours: 40,
    domain: "branch",
    layers: ["算子", "运行时"],
    when: "建议穿插在 S8–S9 期间",
    goal: "能写基本的 CUDA 和 Triton kernel，读懂主流推理引擎的核心机制，并能为论文跑出公平、调优过的 GPU 基线。",
    why: "FPGA 加速器论文几乎都要和 GPU 对比，GPU 基线没调好，结论就站不住。这些也是 AI infra 岗位的核心技能，而且和你在 FPGA 上学的 tiling、算子融合、量化一一对应，迁移成本很低。",
    concepts: [
      "GPU 执行模型：线程、warp、block、SM。对照 FPGA：GPU 靠大量线程分时复用硬件，FPGA 靠把电路空间展开。",
      "存储层次：寄存器、shared memory、L2、HBM。shared memory 分块和你在 FPGA 上的 BRAM 分块是同一个思路。",
      "Tensor Core 与低精度：INT8、FP8，以及 Ampere 架构开始硬件支持的 2:4 结构化稀疏，可以直接和你的 FPGA 稀疏方案对比。",
      "Triton：用 Python 写 GPU kernel，比 CUDA 上手快，适合快速验证想法。",
      "FlashAttention：分块计算加在线 softmax，避免把整个注意力矩阵写回显存。",
      "推理引擎机制：llama.cpp 的量化格式和反量化 kernel；vLLM 的 PagedAttention 和连续批处理。",
      "性能分析：Nsight Systems 看整体时间线，Nsight Compute 看单个 kernel 的带宽和算力利用率。"
    ],
    tasks: [
      { code: "CU-01", t: "读 FlashAttention 论文，把它的分块思路和你在 S8 做的 FPGA 注意力实现对照", frag: true, kind: "read" },
      { code: "CU-02", t: "读 llama.cpp 的量化格式和一个反量化 kernel 的实现", frag: true, kind: "read" },
      { code: "CU-03", t: "写 CUDA 矩阵乘：从朴素版到 shared memory 分块，用 Nsight Compute 看带宽利用率", gpu: true, lab: "cu/03_cuda_gemm" },
      { code: "CU-04", t: "跟着 Triton 官方教程写 GEMM 和融合 softmax，和 CUDA 版本对比性能", gpu: true, lab: "cu/04_triton_ops" },
      { code: "CU-05", t: "用 vLLM 或 TensorRT-LLM 跑和 S9 相同的模型（锁定量化、prompt/输出长度、batch = 1 与功率采样口径），测 tok/s 和能效作为公平 GPU 基线", gpu: true, lab: "cu/05_vllm_baseline" },
      { code: "CU-06", t: "用 PyTorch 的 2:4 半结构化稀疏在支持架构（Ampere+）上跑一次推理（核对 dtype/shape 约束），和你的 FPGA 稀疏方案对比", gpu: true, lab: "cu/06_pytorch_2of4" }
    ],
    deliverable: "一张公平同口径的 GPU 与 FZ5D FPGA 对比表：同一模型的延迟、吞吐、功耗、能效，GPU 一侧附带 profiling 结果证明基线已调优。",
    aiSave: 10,
    harness: {
      self: ["kernel 优化的思路：访存合并、shared memory、tiling 与公平评测协议"],
      ai: ["CUDA 环境、profiling（Nsight）命令和结果整理"],
      skip: ["系统学一遍 CUDA 全部 API"]
    },
    resources: [
      { name: "Kirk & Hwu《Programming Massively Parallel Processors》", note: "CUDA 入门的标准教材，有中文版" },
      { name: "NVIDIA CUDA C++ Programming Guide", url: "https://docs.nvidia.com/cuda/cuda-c-programming-guide/", note: "查阅用" },
      { name: "Triton 官方教程", url: "https://triton-lang.org", note: "矩阵乘和融合 softmax 两篇最值得做" },
      { name: "PyTorch 2:4 半结构化稀疏教程", url: "https://docs.pytorch.org/tutorials/advanced/semi_structured_sparse.html", note: "核对硬件架构、dtype 与矩阵形状约束" },
      { name: "Dao et al., FlashAttention, NeurIPS 2022", url: "https://arxiv.org/abs/2205.14135", note: "分块思想在 GPU 上的代表作" },
      { name: "Kwon et al., vLLM / PagedAttention, SOSP 2023", url: "https://arxiv.org/abs/2309.06180", note: "LLM 推理引擎的 KV Cache 管理" }
    ],
    pitfalls: [
      "拿没调优的 PyTorch eager 模式结果当 GPU 基线，审稿人会质疑对比不公平。",
      "只比吞吐，不比功耗和批大小。端侧 FPGA 的优势通常在 batch = 1 的低延迟与能效。",
      "在支线上投入太多，挤占主线时间，控制在 30–50 小时以内。"
    ],
    questions: [
      "确认实验室可用 NVIDIA GPU 型号（例如 RTX 4090 支持 Ampere/Ada 架构的 2:4 稀疏与 FP8/INT8 对比）。"
    ]
  },

  // AI 系统栈，自上而下。
  stack: [
    { key: "集群", name: "集群与调度", gpu: "Kubernetes、训练集群调度", cover: "none", note: "不涉及。" },
    { key: "分布式", name: "分布式训练", gpu: "Megatron-LM、DeepSpeed、NCCL", cover: "none", note: "不涉及。这条路线做推理，不做训练。" },
    { key: "运行时", name: "推理引擎与运行时", gpu: "vLLM、TensorRT-LLM、llama.cpp", cover: "part", note: "主机和加速器协同、前后处理流水、DMA 调度、KV Cache、prefill 与 decode 的调度。" },
    { key: "编译", name: "AI 编译器", gpu: "TVM、MLIR、Triton", cover: "part", note: "把模型图映射到硬件：图解析、算子映射、层融合、tiling 参数、权重打包。hls4ml、FINN、Allo 都属于这一层。" },
    { key: "算子", name: "算子与 kernel", gpu: "CUDA kernel、FlashAttention", cover: "full", note: "单个算子的高效实现。GPU 上写 kernel，你在 FPGA 上用 HLS/RTL 写电路。" },
    { key: "硬件", name: "硬件与加速器架构", gpu: "GPU、TPU、各类 AI 芯片", cover: "full", note: "计算阵列、片上存储层次、数据流设计，学术上属于计算机体系结构。这是路线的主体。" }
  ],

  // 和 AI 编程助手（harness）协同。
  harness: {
    rules: [
      { k: "self", name: "自己动手", body: "这条路线要你掌握的能力：核心 RTL 和 HLS、架构决策、调试时的判断、实验结论。AI 可以事后 review、解释，但不替你写第一版。" },
      { k: "ai", name: "交给 AI，你来验收", body: "重复性和胶水性的工作：环境搭建、构建脚本、测试激励、批量实验、日志排查、报表生成、主机侧外围代码。前提是有自动化的验收（golden 比对、一条命令的测试），否则省下的时间会在排查它的错误时还回去。" },
      { k: "skip", name: "别做或少做", body: "和目标无关、或者已有现成方案的事：手动重复操作、重复造轮子、超出需要的移植。" }
    ],
    setup: [
      ["S1 起", "每个工程用 git 管理，让 AI 改代码前先提交，改坏了能一键回滚。"],
      ["S1 起", "每个模块配一个 Python golden 和一条命令的自动比对（如 make test）。AI 改完自己跑，通过才算数，这是把活交出去的前提。"],
      ["S2 起", "区分两类脚本入口：含 Block Design 的整板工程用脚本化工程模式（Tcl 重建），纯 RTL 阵列评估用非工程 OOC 模式；裸机构建可走无界面 XSCT + AArch64 GCC，减少 GUI 重复点击。"],
      ["S2 起", "在仓库根目录写一份项目说明（CLAUDE.md 或 AGENTS.md）：FZ5D 器件名（xczu5ev-sfvc784-1-i）、工具版本（2023.1）、目录结构、常用命令，以及不许 AI 改动的文件（引脚约束、已验证的 PS/DDR 配置）。"],
      ["S2 起", "可选：关注 AMD 开源的 Ross AI Assistant 或新版 Vitis IDE MCP 集成，但 2023.1 主线用可复现 Tcl 脚本即可完成自动化，不必为此升级工具版本。"],
      ["S2 起", "远程构建：本机写代码、接板子烧写，综合、实现、HLS 和镜像编译放到服务器上跑，脚本完成同步、批处理构建与拉回报告。"],
      ["S5 起", "FZ5D 接网口并配好 SSH 免密登录，AI 就能替你跑板上测试并汇总三口径日志；烧写启动介质与改启动配置仍由你人工确认。"],
      ["S6 起", "实验结果统一写进 CSV 或 JSON，报告里的表和图由脚本生成，换模型或换配置后重跑一遍即可。"]
    ],
    redlines: [
      "S1–S4 的核心 RTL 和 HLS 第一版自己写，写完再让 AI review，而不是它写你读。这部分能力就是你要学的东西。",
      "引脚约束、电平标准、PS 时钟和 DDR 配置必须对照 FZ5D 原理图与硬件手册亲自核对，不要让 AI 猜测引脚或改动已验证的 PS 预设。",
      "AI 给出的工具选项、API 名称、论文数字，用之前查原文或实际跑一遍。Vivado、Vitis AI、XRT 各版本差异大，它常把不同版本的用法混在一起。",
      "AI 修好的 bug，要让它讲清根因，你能自己复述了再合并。时序问题、DMA 地址窗口与 Cache 一致性问题尤其如此。",
      "报告和论文里的每个数字，都要能追溯到一次实际运行日志。"
    ]
  },

  // 推荐投稿会议与期刊。
  venues: {
    groups: [
      { name: "体系结构与 EDA（主战场）", rows: [
        { lvl: "A", kind: "会议", names: "DAC", fit: 3, note: "最对口的 A 类会议：软硬件协同、FPGA 加速器、量化稀疏的硬件实现都收" },
        { lvl: "A", kind: "会议", names: "ISCA、MICRO、HPCA、ASPLOS", fit: 2, note: "体系结构四大顶会。FPGA 论文也有（如 MICRO'22 的 DFX），但需要架构层面的新见解" },
        { lvl: "A", kind: "期刊", names: "IEEE TCAD、IEEE TC、IEEE TPDS、ACM TACO", fit: 3, note: "会议论文扩展成期刊的主要去处" },
        { lvl: "A", kind: "期刊", names: "ESWEEK 期刊轨（CODES+ISSS、CASES、EMSOFT）", fit: 3, note: "录用后发在 TCAD 特刊，按 TCAD 计；具体规则以当年征稿说明为准" },
        { lvl: "B", kind: "会议", names: "FPGA（ACM/SIGDA）、ICCAD、DATE、ICCD", fit: 3, note: "FPGA 会议是 FPGA 圈公认最好的会，CCF 给 B；对第一篇论文友好" },
        { lvl: "C", kind: "会议", names: "FCCM、FPL、FPT、ASP-DAC", fit: 2, note: "FCCM/FPL 在 FPGA 圈认可度高（具体 CCF 分级请以本校当年认定目录为准）" }
      ] },
      { name: "端侧系统（移动与普适计算）", rows: [
        { lvl: "A", kind: "会议", names: "MobiCom、UbiComp（IMWUT）", fit: 1, note: "讲完整端侧 AI 系统时考虑，纯加速器论文少见" },
        { lvl: "B", kind: "会议", names: "MobiSys、SenSys", fit: 1, note: "同上，偏系统与应用" }
      ] },
      { name: "算法（量化、稀疏、高效模型）", rows: [
        { lvl: "A", kind: "会议", names: "NeurIPS、ICML、CVPR、ICCV", fit: 1, note: "需要算法层面的贡献；硬件感知的量化或稀疏方法加 FPGA 实测可以考虑" },
        { lvl: "—", kind: "会议", names: "MLSys", fit: 2, note: "不在 CCF 目录里，但 AI 系统圈认可度很高" }
      ] }
    ],
    path: [
      ["S6–S7 之后", "自研加速器结合 INT8 / 2:4 稀疏软硬件协同，附同口径 DPU/GPU 基线对比与能效分析", "第一篇可瞄准 FPGA 或 DATE；创新充分冲 DAC；扩展投 TCAD"],
      ["S8 之后", "非线性算子整数硬件化、ViT 动态注意力数据流与能效优化", "DAC、ICCAD、FPGA"],
      ["S9 之后", "嵌入式 FPGA 上的 LLM 解码：多 HP 端口仲裁、带宽利用率优化、稀疏与低比特协同", "DAC、ICCAD、FPGA；有架构级新见解再考虑 HPCA、MICRO"],
      ["两三篇之后", "更通用的空间加速器编译与体系结构方法", "ISCA、MICRO、HPCA、ASPLOS"]
    ],
    refs: [
      ["Zhang et al.（Roofline + tiling）", "FPGA'15", "B"],
      ["FINN", "FPGA'17", "B"],
      ["FlightLLM", "FPGA'24", "B"],
      ["Li et al.（嵌入式 FPGA 跑 7B）", "DATE'25", "B"],
      ["EIE", "ISCA'16", "A"],
      ["DFX", "MICRO'22", "A"]
    ]
  },

  // 实验室唯一主力开发板（FZ5D）
  labBoard: {
    name: "EdgeBoard FZ5D（XCZU5EV，8 GB DDR4）",
    neededFrom: 1,
    lead: "米尔电子生产、百度飞桨生态的端侧 AI 计算卡（FZ5 系列 8 GB 内存版）。本教程全部主线实验均围绕这块板卡设计，实验室同学只需这一块板即可从 S1 完成到 S9。",
    specs: [
      ["芯片与器件名", "XCZU5EV（Zynq UltraScale+ MPSoC EV 系列），Vivado 器件名 xczu5ev-sfvc784-1-i（工业级 -1 速度等级）"],
      ["处理器（PS）", "4 核 Cortex-A53（-1 速度等级上限 1.2 GHz，以实机 XSA 为准）+ 2 核 Cortex-R5"],
      ["DSP48E2", "1,248 个（250 MHz 下按 1 MAC/拍理论全片 INT8 峰值 624 GOPS；32×32 阵列 512 GOPS）"],
      ["片上存储", "144 块 RAMB36（5.184 Mb）+ 64 块 URAM288（18.432 Mb），原始总量约 2.88 MiB"],
      ["内存（仅 PS 侧）", "8 GB DDR4-2400P，64 位，PHY 1,200 MHz / 控制器 600 MHz，理论峰值 19.2 GB/s；无 PL 侧独立 DDR"],
      ["PS–PL 数据端口", "S_AXI_HP0..3_FPD（单 128-bit 口 @ 250 MHz 单向理论上限 4.0 GB/s）与 M_AXI_HPM0/1_FPD 控制口"],
      ["启动与存储", "32 GB eMMC（SD0）、64 MB QSPI Flash、TF 卡槽 J4（SD1，SW1 拨 OFF/ON/OFF/ON 启动）"],
      ["调试与外设接口", "J1（6 针 JTAG）、J13（Micro-USB UART0 串口）、千兆网口、4×USB 3.0（J9/J10）、J6（PS miniDP 输出）、J22（ADV7619 PL HDMI 输入）、MIO43 RUN 灯（D46）"],
      ["视频编解码（VCU）", "EV 系列硬核 H.264 / H.265 编解码器"],
      ["软件生态说明", "出厂百度 EdgeBoard 为旧版 2019.1/2020.1 BSP（官方 ResNet-50 标称约 21.28 ms/帧，折合约 47 FPS）；本路线采用 Vivado/Vitis 2023.1 与实验室锁定的现代 Yocto Linux 镜像"]
    ],
    highlights: [
      "单板覆盖全主线：1,248 个 DSP 可容纳 32×32 脉动或外积阵列（1,024 DSP，250 MHz 已验证布线收敛）；8 GB 内存让 0.35B–1.5B LLM 可在 Linux 下稳定运行，并具备短上下文 7B INT4 的容量条件。",
      "与 Kria KV260（XCK26）资源同级：二者同为 ZU5EV 级别且同配 64-bit DDR4-2400（19.2 GB/s），KV260 上的相关论文（如 DATE'25、Hummingbird）与 DPU 设计具有较高参考价值；但板级 PS 配置、速度等级与引脚均以 FZ5D 为准。",
      "PL 侧无板载用户 LED 与按键：S1 采用 PS 侧 MIO43 RUN 灯与 VIO 调试核完成入门，S2 起主要依靠 UART0、System ILA 与 Linux SSH 调试。",
      "注意 64 块 URAM 与 HP 端口上限：做 DPU 基线时避开需 68 URAM 的全 URAM B4096；做 LLM 解码时区分双 HP 口 8.0 GB/s 上限与 PS DDR 19.2 GB/s 物理上限。",
      "资料获取方式：MYIR 公开的硬件手册与中文《FPGA 指导手册》可直接查阅，受限原理图与锁定 Linux 镜像包由实验室内部统一提供。"
    ],
    stagePlan: [
      ["S1 上板入门", "PS 最小系统与 hello_world，PS 驱动 MIO43 RUN 灯（D46），PL 流水灯经 VIO 观察", "确认 J1 JTAG、J13 UART0 与 8 GB DDR4 初始化正常"],
      ["S2 FPGA 与 AXI", "建立 minimal/linux 两版脚本模板、脉动阵列 OOC 扫规模、先仿真再上板 AXI-Lite + ILA + Simple DMA 回环", "核实 32×32 收敛与 N = 36 触顶，掌握 32-bit DMA 低 2 GiB 映射与 Cache 维护"],
      ["S3 HLS", "5 档 INT8 GEMM、两阶段 3×3 卷积、128-bit m_axi 分块 GEMM 上板实测与 2:4 稀疏", "区分循环 II、每拍 MAC 数与三口径计时，关闭 2023.1 自动分区做清晰对照"],
      ["S4 加速器架构", "ResNet-18 逐层统计、FZ5D 三边界 Roofline、144 RAMB36 + 64 URAM288 分块扫描与整数 Requantize Golden", "同时看清全片 624 GOPS/19.2 GB/s 与双 HP 512 GOPS/8.0 GB/s 两条边界"],
      ["S5 Linux 集成", "刷写锁定 FZ5D Yocto 镜像（SD1 冷启动）、UIO 静态映射、fpgautil 动态加载与薄 DMA 驱动调用 GEMM", "确保 PMUFW/TF-A/内核配对，拆分端到端墙钟、PL 忙周期与有效载荷带宽"],
      ["S6 分类模型", "ORT 静态 QDQ 导出、小 CNN bit-exact 核对、完整分类网络上板（含稠密与 2:4 稀疏）及整板能效；选做 B3136 DPU", "通过 C++ 原生算子消除 Python 回调瓶颈，关注 ARM 端量化与打包耗时"],
      ["S7 检测与分割", "检测算子扩展、U-Net 跳跃连接活跃内存分析、单图 → 录制流 → USB UVC 实时检测与语义分割", "将视频链路与显示解耦，主线走 V4L2 USB 摄像头与有界队列"],
      ["S8 Transformer", "定点 softmax/LayerNorm/GELU、多头注意力、DeiT-Tiny 与 CLIP 图像编码器上板，并完成 Decoder 四算子预备", "做好非线性算子异常保护，区分双编码器 CLIP 与生成式 VLM"],
      ["S9 大语言模型", "GGUF 字节与 KV 预算、A53 基线、llama.cpp + RTL 整网联调、双 HP 稳态版 → 多口优化版与稀疏解码；选做 7B 挑战", "先达成双 HP 8.0 GB/s 下的稳态基准，再优化多 HP 仲裁与高 6 GiB 地址窗口"]
    ],
    note: "首次在 FZ5D 上电调试若串口无输出，建议按顺序检查：SW1 拨码模式（JTAG 全 ON，SD1 为 OFF/ON/OFF/ON）、12 V/3 A 供电与 J13 波特率 115200 8N1，以及顶部「硬件资料勘误」中的接口与引脚更正。"
  },

  // 实验室后续升级板卡参考
  boards: [
    {
      name: "ZCU104 / ZCU102",
      chip: "Zynq UltraScale+（ZU7EV / ZU9EG）",
      spec: "1,728 / 2,520 DSP，更宽裕片上存储",
      price: "万元级（以实际采购为准）",
      covers: "S6–S8，资源更宽裕",
      note: "Vitis AI 官方支持参考平台（核对对应版本），学术论文基线常用。"
    },
    {
      name: "Alveo U55C / U280",
      chip: "Virtex UltraScale+ HBM",
      spec: "9,024 DSP，HBM2 约 460 GB/s，PCIe 插卡",
      price: "数万元级",
      covers: "S9 将 LLM 解码提升一个数量级",
      note: "高带宽 HBM 加速卡，插在服务器使用（U280 已逐步停产，新采购多选 U55C 或云实例）。"
    },
    {
      name: "Versal VEK280",
      chip: "Versal AI Edge（AIE-ML）",
      spec: "AI Engine 阵列 + 可编程逻辑",
      price: "数万元级",
      covers: "S8–S9 前沿异构探索",
      note: "AI Engine 编程模型（ADF / MLIR-AIE）与传统 HLS 不同，需要额外学习成本。"
    }
  ],

  // 作者个人板卡专栏（独立于实验室主线）
  personalBoard: {
    notice: "说明：本专栏仅归档教程作者个人的 ALINX 开发板（AXU4EVB-E V3.0 与实板 Linux 工程使用的 AXU4EV-F）的硬件参数、双板对照实验、XCZU4EV 器件对比以及实测排坑记录。实验室公共主线（S0–S9）仅需 EdgeBoard FZ5D 即可完整完成，其他同学可直接跳过本节。",
    models: [
      {
        name: "ALINX AXU4EVB-E V3.0（文档对照板）",
        lead: "基于 XCZU4EV 的核心板加载板方案，与 FZ5D 相比少约四成 DSP、PS 内存为 4 GB，但载板自带 PL 侧用户 LED/按键及一块 1 GB 的 PL 侧独立 DDR4。具体载板接口以 ALINX 官方《AXU4EVB-E User Manual》为准。",
        specs: [
          ["芯片", "XCZU4EV-1SFVC784I（Zynq UltraScale+ MPSoC EV 系列，与 FZ5D 同代同封装）"],
          ["处理器（PS）", "4 核 Cortex-A53（-1 等级 1.2 GHz）+ 2 核 Cortex-R5"],
          ["DSP48E2", "728 个（约为 FZ5D 1,248 DSP 的 58%）"],
          ["片上存储", "128 块 RAMB36（4.6 Mb）+ 48 块 URAM288（13.8 Mb），原始总量约 2.30 MiB"],
          ["PS 侧内存", "4 GB DDR4，64 位，2400 Mbps，理论峰值约 19.2 GB/s（带宽与 FZ5D 相同）"],
          ["PL 侧独立内存", "1 GB DDR4，16 位，2132 Mbps，理论峰值约 4.3 GB/s（FZ5D 无此配置）"],
          ["板载外设", "PL 侧具备独立 LED 与按键（可直接做物理流水灯 .xdc 练习），MIPI/HDMI/DP 等按官方手册核对"]
        ],
        notes: [
          "适合与 FZ5D 做“算力与带宽”单变量对照：两者 PS 侧 DDR4 带宽均为 19.2 GB/s，主要差别在 DSP 数量（728 与 1,248）和内存容量（4 GB 与 8 GB）。",
          "PL 侧 1 GB DDR4 的实际作用：其 4.3 GB/s 带宽低于 PS 侧 19.2 GB/s，单独存放权重无法提速；仅当数据通路可并行访问且 PS 通道已接近饱和时（例如把 KV Cache 或一路激活分离至 PL DDR，与 PS 权重读取并行），才能提供额外的聚合带宽。",
          "与 FZ5D 一样不在 Vitis AI 和 PYNQ 的官方支持列表内，DPU 集成与 PYNQ 移植需自行维护。"
        ],
        reach: [
          ["S1–S5", "全部可在该板完成；PL 侧带物理 LED 和按键，适合练习编写 .xdc"],
          ["S6–S8", "按 728 DSP 缩小自研阵列（如 24×24 = 576 DSP）或配较小规模 DPU（B1600–B2304）"],
          ["S9 LLM", "0.5B–1.5B 与 FZ5D 带宽相同、解码速度接近；4 GB 内存跑 7B INT4 只能走精简裸机，因此 7B Linux 挑战放在 8 GB 的 FZ5D 上进行"]
        ]
      },
      {
        name: "ALINX AXU4EV-F（个人 Linux 实板工程记录）",
        lead: "作者本地 AXU4EV_linux 工程实际使用的板型为 AXU4EV-F（同芯片 XCZU4EV，IDCODE 04721093，4 GiB PS DDR、SD1 TF、SD0 eMMC、PS DisplayPort）。此处单列区分，避免与 AXU4EVB-E V3.0 的载板约束和手册混淆。",
        specs: [
          ["目标芯片与实测 ID", "XCZU4EV（JTAG 实测 IDCODE 04721093）"],
          ["Linux 基线", "Yocto 6.0 Wrynose / BitBake 2.18.0 / meta-xilinx rel-v2026.2 / Linux 6.18.40"],
          ["实板验证状态", "JTAG/RAM 启动四核 A53 上线（无屏 MemAvailable 约 3.45 GB，CMA 128 MiB），DP connector 与 USB 枚举正常；修订版 SD 镜像已完成整段写卡回读校验"]
        ],
        notes: [
          "ALINX 专属的设备树、XSA、启动配方与验证日志均保存在独立个人工程中，不并入实验室 FZ5D 主线。"
        ]
      }
    ],
    comparisons: [
      ["S1 上板对照", "在 AXU4EVB-E 上复用同一份 led_flow.v，编写物理 LED 与按键的 .xdc 约束文件", "体会 RTL 保持不变、仅替换 PS 配置与引脚约束的跨板移植方式"],
      ["S2 双板模板与 OOC", "分别在 XCZU5EV（1,248 DSP）与 XCZU4EV（728 DSP）上做脉动阵列 OOC 扫描，并整理两板 PS 配置差异表（DDR、时钟、MIO、启动拨码）", "对比 24×24 与 32×32 的阵列规模边界，理解 PS 配置为何强绑定开发板"],
      ["S3 HLS 跨器件综合", "在同一份 HLS 工程中新建 XCZU4EV solution 复跑 csynth（仅需器件库，无需实物板）", "观察 pragma 对应的 II 和资源利用率如何随目标器件变化"],
      ["S4 双芯片 Roofline", "在 FZ5D Roofline 图上叠加 728 DSP 算力上限", "当带宽上限相同而算力上限降低时，观察哪些卷积层从带宽受限转为算力受限"],
      ["S5 Linux 与设备树", "对比 ALINX 现成 BSP / 个人 AXU4EV-F Yocto 工程与 FZ5D 镜像的设备树差异", "体会厂商 BSP 成熟度对启动与外设调试工作量的影响"],
      ["S6 DPU 缩放对照", "若已搭建 DPU 平台，在 XCZU4EV 上配 B1600–B2304 与 FZ5D 的 B3136 对照", "得到同代芯片下吞吐、功耗随 DSP 规模变化的实测数据"],
      ["S7 视频链路对照", "若 AXU4EVB-E 配有 MIPI 摄像头模组，与 FZ5D 的 USB UVC 链路做延迟对比", "比较 MIPI CSI-2 硬件直采与 USB UVC 协议栈在延迟和 CPU 占用上的差异"],
      ["S9 PL DDR 探索", "在 AXU4EVB-E 上测同一 0.5B 模型 tok/s，并尝试将 KV Cache 独立映射至 PL 侧 1 GB DDR4", "验证 PS 带宽相同导致基准 tok/s 相近，并评估双通道并行分离 KV 的净收益"]
    ],
    bringupNotes: [
      "TF-A 与 PMUFW 版本配对（AXU4EV-F 实板记录）：实测 2026.2 TF-A 向 2023.1 PMUFW 发送带标记的 IPI 会无响应并导致启动卡死；改用配对的 2023.1 TF-A 与 2023.1 PMUFW/FSBL 后，正常进入 U-Boot 2026.01 与 Linux 6.18.40。",
      "Mali GPU Lima 驱动触发 SError（AXU4EV-F 实板记录）：在现代内核上启用开源 Lima 驱动初始化 Mali-400 MMU 时触发过内核 SError，在设备树中禁用该 GPU 节点后启动与 Weston 桌面恢复稳定。",
      "14 针下载器转接注意：ALINX 配套的 2.0 mm 14 针 JTAG 下载器连接 FZ5D 的 J1（2.54 mm 6 针）时，须按引脚名称一一对应转接，切忌接反 VREF 与 GND。"
    ],
    refs: [
      { name: "ALINX AXU4EVB-E 官方用户手册（PDF）", url: "https://www.alinx.com/public/upload/file/AXU4EVB-E_User_Manual.pdf", zh: true, note: "AXU4EVB-E V3.0 原理、PL DDR 与载板接口依据" },
      { name: "ALINX AXU4EV-F 官方产品页", url: "https://www.en.alinx.com/Product/SoC-Development-Boards/Zynq-UltraScale-plus-MPSoC/AXU4EV-F.html", note: "个人 Linux 工程实板型号参考" }
    ]
  },

  // 硬件资料勘误（仅记录 FZ5D 原理图、厂商手册与芯片手册里的错漏）
  errata: [
    {
      where: "FZ5D · RUN 灯引脚（D46）",
      date: "2026-11-18 实机核对",
      issue: "原理图符号表格里 MIO42 和 MIO43 紧挨着，摘录引脚时容易看串行，把 RUN 灯当成 MIO42；写错后灯不会闪，程序实际一直在翻转风扇控制脚。另外板上有好几颗绿灯，容易把旁边常亮的 D3 当成用户灯。",
      fix: "全板能用程序控制的 LED 只有 D46。它的绿灯（RUN，网络名 SYS_STATUS_LED）接在 PS_MIO43（球号 K19），高电平有效；MIO42（L18）是风扇控制 FAN_CTRL。D46 是红绿双色封装，红灯常亮，闪烁时呈“纯红 ↔ 黄绿”交替；旁边的独立绿灯 D3 是 PS_DONE，配置完成后常亮，不受软件控制。"
    },
    {
      where: "FZ5D · JTAG 与串口编号（J1 / J13）",
      date: "2026-11-11 核对更正",
      issue: "米尔《快速使用指南》把 JTAG 口错写成了 J13，按这份指南找接口会和板子对不上。",
      fix: "以硬件说明文档、原理图和 PCB 丝印为准：J1（6 针 2.54 mm 排针）才是 JTAG，PCB 背面印有 6 根引脚名称（VREF_3.3V、TDI、TDO、TCK、TMS、GND），接线按名称一一对应；J13 是 Micro-USB 调试串口（接 PS UART0，MIO26/27），只用于串口通信，不能代替下载器。"
    },
    {
      where: "FZ5D · CPU 主频与 DDR4 容量",
      date: "2026-11-27 核对更正",
      issue: "部分宣传页写 Cortex-A53 主频 1.5 GHz，实机达不到；另外旧版硬件手册正文还留着 4 GB 版本的 DDR4 颗粒说明，配置 PS 时容易抄成 4 GB 参数。",
      fix: "查阅 AMD DS925 数据手册可知，FZ5D 使用的 xczu5ev-sfvc784-1-i 为工业级 -1 速度等级，Cortex-A53 上限为 1.2 GHz，Vivado 里按 1200 MHz 配置即可。内存方面，FZ5D 为 8 GB 64 位 DDR4-2400P，全部位于 PS 侧（PL 侧没有独立 DDR）；配置前核对一下手里板卡的内存丝印，确认是 8 GB 版本。"
    },
    {
      where: "FZ5D · 视频接口与 miniDP 转接",
      date: "2026-11-27 实机核对",
      issue: "厂商手册不同章节对 MIPI 接口位号的标注有出入；另外实测 J6（miniDP）经普通被动转接线接 HDMI 显示器时，虽然能检测到接入（HPD=1），但 AUX/EDID 通信持续超时，系统会判定为未接显示器。",
      fix: "视频接口按实际通路区分：J9/J10 为 PS 侧 USB 3.0，可直接接免驱 USB 摄像头；J6 为 PS 侧 miniDP 输出，外接屏幕建议使用原生 DP 显示器或验证过的主动转接器；J22 是经 ADV7619 接到 PL 侧的 HDMI 输入，需要另写 PL 视频接收逻辑。MIPI 接口使用前请对照原理图和板载丝印逐针核对。"
    }
  ],

  // 硬件周边技能：要不要学
  sideSkills: [
    {
      name: "FPGA 的数据通路：DMA、AXI-Stream、跨时钟域、视频输入",
      verdict: "yes", label: "要学",
      body: "AI 部署的瓶颈经常不在计算，而在数据怎么进出 FPGA。这部分是传统 FPGA 工程里和你最相关的，已经融入 S2（AXIS 帧缓冲与 Simple DMA 回环）、S5（Linux DMA 驱动）与 S7（USB UVC 流水），不用另开一条线。"
    },
    {
      name: "高速数据采集：ADC 接口、LVDS、JESD204、千兆网或 PCIe 采集卡",
      verdict: "part", label: "按项目再学",
      body: "只有应用需要从传感器直接采数据再推理时才用得上，比如雷达、工业检测、医疗信号。等项目确定再补，有 S2 的基础大约 2–4 周能上手。纯摄像头图像输入用不到。"
    },
    {
      name: "传统数字信号处理：FIR、FFT、DDS 等",
      verdict: "part", label: "按项目再学",
      body: "模型输入是雷达、音频、振动这类一维信号时，把预处理放在 FPGA 上很有价值；做图像就跳过。图像预处理（缩放、颜色转换）已经包含在 S7 里。"
    },
    {
      name: "STM32 等单片机",
      verdict: "no", label: "不用学",
      body: "Zynq 的 ARM 端跑 Linux，你需要的是嵌入式 Linux（启动链、设备树、UIO、DMA 驱动），已经加进 S5。单片机裸机开发和 TinyML 是另一条路线，与 FPGA 加速器的知识几乎不复用。"
    },
    {
      name: "PCB 画板",
      verdict: "no", label: "不用学，会看原理图就够",
      body: "实验室的 EdgeBoard FZ5D 已经是成熟的核心板加载板，不需要自己画高速板。DDR、高速串行这类 PCB 工程与你的 AI 部署目标无关；只需要读懂 FZ5D 的硬件手册与原理图：供电、时钟、MIO、DDR 与外设接口，一两天就够。"
    },
    {
      name: "模拟电路",
      verdict: "no", label: "不用补",
      body: "只在画板和设计 ADC 前端时才用得上。数字设计需要的电气常识（时钟、电平、上下拉），S1–S2 和看原理图时顺带就会了。"
    }
  ],

  // 量化与数据格式约定
  contract: [
    { id: "c0", t: "位宽与累加器", def: "权重与激活默认 INT8，乘加累加器与偏置（bias）均为 INT32，避免多通道卷积溢出。", try: "W4A8、GGML Q4_0（LLM 权重）、逐层混合精度" },
    { id: "c1", t: "量化方式与零点", def: "对称量化（zero_point = 0）；权重按输出通道（per-channel），激活按整个张量（per-tensor）。", try: "LLM 权重按 32/64/128 分组量化，如 Q4_0 每 32 权重配 1 个 FP16 scale" },
    { id: "c2", t: "scale 的定点表示", def: "将浮点有效倍率 S_eff = (S_in × S_w) / S_out 离线转为定点乘数 M（INT32/INT64 中间积）加右移位数 shift，硬件全程整数执行。", try: "2 的幂 scale（仅需移位）" },
    { id: "c3", t: "舍入与饱和区间", def: "对齐 ONNX QuantizeLinear 规范，采用 round-to-nearest-even（四舍六入五成双），溢出饱和至 [-128, 127]。", try: "对比硬件简化舍入对深层精度的影响" },
    { id: "c4", t: "稀疏模式与分组轴", def: "第一版不做稀疏；第二版沿输入归约维（K 维）采用 2:4 结构化稀疏（每 4 个权重最多保留 2 个非零，并记录尾组与微调策略）。", try: "块稀疏、更高稀疏率的 N:M 稀疏" },
    { id: "c5", t: "存储与打包格式", def: "稠密权重按 128-bit AXI 总线位宽离线对齐打包；2:4 稀疏每组存 2 个 INT8 值加 2 个 2-bit 索引（20 bit/组，裸节省 37.5%，另计对齐与 scale）。", try: "Q4_0 紧凑 144 B / 256 权重包、bitmask / CSR" },
    { id: "c6", t: "非线性与残差层", def: "CNN 卷积与残差全整数化（残差 Add 先做双分支 scale 对齐）；Transformer 与 LLM 初期允许 CPU 浮点参考并记录卸载比例，随后逐步定点或整数化。", try: "I-BERT 式全整数近似" },
    { id: "c7", t: "导出产物格式", def: "QDQ ONNX 加对齐的 weights.bin，再附一份 manifest.json（记录 schema 版本、字节序、layout、opset、文件 SHA-256、每层 scale/M/shift 与 CPU/PL 放置清单）。", try: "LLM 阶段直接采用 GGUF 并关闭原生 repack 布局" },
    { id: "c8", t: "逐层比对 Golden", def: "固定输入样例（含少量极值样例），同时导出浮点参考与整数域逐层输入输出 golden，每层带明确编号与容差阈值。", try: "" },
    { id: "c9", t: "精度验收线", def: "在固定验证集划分下，INT8 分类模型 Top-1 相对 FP32 绝对下降不超过 1 个百分点；检测看 COCO mAP、分割看 mIoU、LLM 看固定提示一致率与 WikiText-2 PPL。", try: "INT4 与 2:4 稀疏版本单独列出精度与速度权衡" }
  ]
};
