`timescale 1ns/1ps
// S2-03 自定义 AXI4-Lite 从设备（32 位加法器寄存器外设）。
// 说明：
//   - 模块名、端口名及 (* X_INTERFACE_... *) 属性请勿修改（Vivado 依靠这些属性将端口聚合成 S_AXI 总线）；
//   - 详细协议规则、寄存器定义与实验步骤见同目录 README.md。
module axil_adder_regs (
    // ==================== 时钟与复位 ====================
    (* X_INTERFACE_PARAMETER = "ASSOCIATED_BUSIF S_AXI, ASSOCIATED_RESET aresetn" *)
    input  wire        aclk,          // 全局同步时钟（上升沿有效，5 个通道均工作于此时钟域）
    (* X_INTERFACE_PARAMETER = "POLARITY ACTIVE_LOW" *)
    input  wire        aresetn,       // 低电平有效同步复位（0 复位，1 正常；复位期 5 个 ready/valid 输出必须全为 0）

    // ==================== 写地址通道 (AW: 主机 -> 从设备) ====================
    (* X_INTERFACE_INFO = "xilinx.com:interface:aximm:1.0 S_AXI AWADDR" *)
    (* X_INTERFACE_PARAMETER = "PROTOCOL AXI4LITE, DATA_WIDTH 32, ADDR_WIDTH 16" *)
    input  wire [15:0] s_axi_awaddr,  // 写目标 16 位字节偏移地址（在 awvalid && awready 握手时锁存）
    input  wire [2:0]  s_axi_awprot,  // AXI 写保护/特权属性（本实验忽略，保留端口供 Vivado 识别接口）
    input  wire        s_axi_awvalid, // 主机置 1 表示 s_axi_awaddr 有效
    output wire        s_axi_awready, // 从设备置 1 表示可接收写地址（复位中 / 已暂存 AW / bvalid==1 时必须为 0）

    // ==================== 写数据通道 (W: 主机 -> 从设备) ====================
    input  wire [31:0] s_axi_wdata,   // 32 位写入数据（在 wvalid && wready 握手时锁存）
    input  wire [3:0]  s_axi_wstrb,   // 字节写选通掩码：wstrb[0] 对应 [7:0]，wstrb[3] 对应 [31:24]，1 写入、0 保持
    input  wire        s_axi_wvalid,  // 主机置 1 表示 s_axi_wdata 与 s_axi_wstrb 有效
    output wire        s_axi_wready,  // 从设备置 1 表示可接收写数据（复位中 / 已暂存 W / bvalid==1 时必须为 0）

    // ==================== 写响应通道 (B: 从设备 -> 主机) ====================
    output reg  [1:0]  s_axi_bresp,   // 写响应码：OKAY(2'b00) 或 SLVERR(2'b10)，bvalid==1 期间保持不变
    output reg         s_axi_bvalid,  // 从设备置 1 表示写入完成且 bresp 有效（AW 与 W 均握手后拉高，握手后下一拍拉低）
    input  wire        s_axi_bready,  // 主机置 1 表示接收本次写响应

    // ==================== 读地址通道 (AR: 主机 -> 从设备) ====================
    input  wire [15:0] s_axi_araddr,  // 读目标 16 位字节偏移地址（在 arvalid && arready 握手时采样译码）
    input  wire [2:0]  s_axi_arprot,  // AXI 读保护/特权属性（本实验忽略，保留端口供 Vivado 识别接口）
    input  wire        s_axi_arvalid, // 主机置 1 表示 s_axi_araddr 有效
    output wire        s_axi_arready, // 从设备置 1 表示可接收读地址（复位中 / rvalid==1 上一笔读未取走时必须为 0）

    // ==================== 读数据通道 (R: 从设备 -> 主机) ====================
    output reg  [31:0] s_axi_rdata,   // 32 位读回数据（非法读输出 0；AR 握手时锁存，rvalid==1 期间保持不变）
    output reg  [1:0]  s_axi_rresp,   // 读响应码：OKAY(2'b00) 或 SLVERR(2'b10)，rvalid==1 期间保持不变
    output reg         s_axi_rvalid,  // 从设备置 1 表示 rdata 与 rresp 有效（rready==0 时保持不变，握手后下一拍拉低）
    input  wire        s_axi_rready   // 主机置 1 表示接收本次读数据与读响应
);
    // 6 个合法寄存器的字节偏移地址（其余偏移均为非法地址，返回 SLVERR）
    localparam [15:0] ID     = 16'h00, // RO：固定硬件标识 ID_VERSION
                      CTRL   = 16'h04, // WO：控制寄存器，仅 wstrb[0]==1 时生效；bit[1] 清 done，bit[0] 算 A+B 并置 done
                      A      = 16'h08, // RW：32 位加数 OPERAND_A（按 wstrb[3:0] 逐字节更新）
                      B      = 16'h0c, // RW：32 位加数 OPERAND_B（按 wstrb[3:0] 逐字节更新）
                      RESULT = 16'h10, // RO：最近一次加法结果
                      STATUS = 16'h14; // RO：{31'b0, done}，bit[0] 为粘滞完成标志

    // 固定硬件版本号（0x465A = ASCII "FZ"，0201 = 版本 2.1）
    localparam [31:0] ID_VERSION = 32'h465a0201;

    // AXI 2-bit 响应码（用于 s_axi_bresp 与 s_axi_rresp）
    localparam [1:0]  OKAY       = 2'b00, // 正常完成
                      SLVERR     = 2'b10; // Slave Error（从设备错误）：写只读/读只写/未对齐/越界地址
                                          // 注意：返回 SLVERR 时仍须拉高 bvalid/rvalid 完成握手，避免总线挂死

    // =========================================================================
    // TODO：补全写通道、读通道与 6 个寄存器的实现，建议按以下 4 部分组织：
    //
    // 1. 端口类型区分：
    //    - s_axi_awready / s_axi_wready / s_axi_arready 声明为 output wire，适合用组合 assign 驱动：
    //        assign s_axi_awready = aresetn && !aw_pending && !s_axi_bvalid;
    //        assign s_axi_wready  = aresetn && !w_pending  && !s_axi_bvalid;
    //        assign s_axi_arready = aresetn && !s_axi_rvalid;
    //    - s_axi_bresp / s_axi_bvalid / s_axi_rdata / s_axi_rresp / s_axi_rvalid 为 output reg，
    //      在 always @(posedge aclk) 中使用非阻塞赋值 (<=) 更新。
    //
    // 2. 同步复位（if (!aresetn)）：
    //    - 清零 s_axi_bvalid、s_axi_rvalid、aw_pending、w_pending 及所有内部寄存器；
    //    - 配合上述 assign，复位期间 5 个 valid/ready 输出均保持为 0。
    //
    // 3. 写通道（AW / W 到达顺序无关，可先后到达或同拍到达）：
    //    - s_axi_awvalid && s_axi_awready 握手时：锁存 s_axi_awaddr，置 aw_pending <= 1；
    //    - s_axi_wvalid  && s_axi_wready  握手时：锁存 s_axi_wdata 与 s_axi_wstrb，置 w_pending <= 1；
    //    - 当 aw_pending && w_pending 均为 1 时：清零两个 pending 标志、置 s_axi_bvalid <= 1，
    //      并按锁存的写地址执行写入：
    //        * CTRL：仅当锁存的 wstrb[0] == 1 时生效；bit[1] 清 done，bit[0] 计算 A + B 并置 done = 1
    //                （两位同时为 1 时先清后置，最终 done 为 1），响应 OKAY；
    //        * A / B：按锁存的 wstrb[3:0] 逐字节更新 [7:0]/[15:8]/[23:16]/[31:24]，响应 OKAY；
    //        * 其余地址（只读寄存器 ID/RESULT/STATUS、未对齐或越界地址）：不修改寄存器，响应 SLVERR。
    //    - 当 s_axi_bvalid && s_axi_bready 握手成立时，清零 s_axi_bvalid <= 0（bready==0 时保持不变）。
    //
    // 4. 读通道（AR / R，与写通道相互独立）：
    //    - s_axi_arvalid && s_axi_arready 握手当拍，立即按 s_axi_araddr 译码并锁存至 s_axi_rdata / s_axi_rresp：
    //        * ID / A / B / RESULT / STATUS -> 输出对应寄存器值，s_axi_rresp <= OKAY；
    //        * 其余地址（只写寄存器 CTRL、未对齐或越界地址）-> s_axi_rdata <= 32'h0，s_axi_rresp <= SLVERR；
    //      同时置 s_axi_rvalid <= 1（确保后续写操作不会覆盖已锁存的读数据）。
    //    - 当 s_axi_rvalid && s_axi_rready 握手成立时，清零 s_axi_rvalid <= 0（rready==0 时保持不变）。
    // =========================================================================

endmodule
