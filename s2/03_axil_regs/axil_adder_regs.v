`timescale 1ns/1ps
// S2-03 自定义 AXI4-Lite 从设备（32 位加法器寄存器外设）。
// 端口与 Vivado 接口属性已给定，由实验者完成实现；规格见同目录 README.md。
module axil_adder_regs (
    (* X_INTERFACE_PARAMETER = "ASSOCIATED_BUSIF S_AXI, ASSOCIATED_RESET aresetn" *)
    input  wire        aclk,
    (* X_INTERFACE_PARAMETER = "POLARITY ACTIVE_LOW" *)
    input  wire        aresetn,

    (* X_INTERFACE_INFO = "xilinx.com:interface:aximm:1.0 S_AXI AWADDR" *)
    (* X_INTERFACE_PARAMETER = "PROTOCOL AXI4LITE, DATA_WIDTH 32, ADDR_WIDTH 16" *)
    input  wire [15:0] s_axi_awaddr,
    input  wire [2:0]  s_axi_awprot,
    input  wire        s_axi_awvalid,
    output wire        s_axi_awready,

    input  wire [31:0] s_axi_wdata,
    input  wire [3:0]  s_axi_wstrb,
    input  wire        s_axi_wvalid,
    output wire        s_axi_wready,

    output reg  [1:0]  s_axi_bresp,
    output reg         s_axi_bvalid,
    input  wire        s_axi_bready,

    input  wire [15:0] s_axi_araddr,
    input  wire [2:0]  s_axi_arprot,
    input  wire        s_axi_arvalid,
    output wire        s_axi_arready,

    output reg  [31:0] s_axi_rdata,
    output reg  [1:0]  s_axi_rresp,
    output reg         s_axi_rvalid,
    input  wire        s_axi_rready
);
    localparam [15:0] ID     = 16'h00,
                      CTRL   = 16'h04,
                      A      = 16'h08,
                      B      = 16'h0c,
                      RESULT = 16'h10,
                      STATUS = 16'h14;
    localparam [31:0] ID_VERSION = 32'h465a0201;
    localparam [1:0]  OKAY   = 2'b00,
                      SLVERR = 2'b10;

    // TODO：完成写通道（AW / W / B）与读通道（AR / R）以及 6 个寄存器逻辑：
    // 1. 复位阶段（!aresetn）务必保证 s_axi_awready、s_axi_wready、s_axi_arready、
    //    s_axi_bvalid、s_axi_rvalid 全为 0，并清零待处理状态与寄存器。
    // 2. AW 与 W 可按任意先后到达：用独立锁存标志（如 aw_pending / w_pending）分别接收，
    //    在上一笔写响应（s_axi_bvalid）尚未被接收时不要再接收新的 AW 或 W。
    // 3. 只有当 AW 与 W 都已到达时才执行写入并拉高 s_axi_bvalid：
    //    - CTRL：仅当 WSTRB[0] 为 1 时有效；bit 1 清 done，bit 0 计算 A + B 并置 done。
    //    - OPERAND_A / OPERAND_B：按 WSTRB[3:0] 逐字节更新。
    //    - 其余地址（含只读寄存器与未对齐/越界地址）写操作返回 s_axi_bresp = SLVERR。
    // 4. 读通道（AR / R）与写通道相互独立；在 s_axi_rvalid 未拉高时可接收 AR，
    //    将对应寄存器值与 OKAY（或非法地址下的 0 与 SLVERR）锁存输出，直到 s_axi_rready 握手完成。

endmodule
