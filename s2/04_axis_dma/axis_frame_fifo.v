`timescale 1ns/1ps
// S2-04 AXI4-Stream 帧缓冲同步 FIFO（基于 S1-02 同步 FIFO 扩展 TKEEP 与 TLAST）。
// 参数与端口已给定，由实验者完成实现；规格见同目录 README.md。
module axis_frame_fifo #(
    parameter integer DATA_BYTES = 4,
    parameter integer DEPTH      = 8  // 须支持任意正整数（含 DEPTH = 1 与非 2 的幂）
) (
    input  wire                        aclk,
    input  wire                        aresetn,       // 同步低电平有效复位

    input  wire [DATA_BYTES*8-1:0]     s_axis_tdata,
    input  wire [DATA_BYTES-1:0]       s_axis_tkeep,
    input  wire                        s_axis_tlast,
    input  wire                        s_axis_tvalid,
    output wire                        s_axis_tready,

    output wire [DATA_BYTES*8-1:0]     m_axis_tdata,
    output wire [DATA_BYTES-1:0]       m_axis_tkeep,
    output wire                        m_axis_tlast,
    output wire                        m_axis_tvalid,
    input  wire                        m_axis_tready
);
    // TODO：
    // 1. 将 {s_axis_tlast, s_axis_tkeep, s_axis_tdata} 整体存入同一个存储字（位宽 9*DATA_BYTES + 1）。
    // 2. 复位期间（!aresetn）使 s_axis_tready = 0、m_axis_tvalid = 0，并清零读写指针与元素计数 used。
    // 3. 注意 DEPTH 可能不是 2 的幂（也可能为 1）：
    //    - 指针位宽可用 DEPTH > 1 ? $clog2(DEPTH) : 1；
    //    - 指针回绕使用 == DEPTH-1 ? 0 : ptr + 1'b1，不要直接依赖二进制溢出回绕。
    // 4. 满时不接受写入（s_axis_tready = aresetn && (used < DEPTH)），非空时以首字直通方式输出队头。

endmodule
