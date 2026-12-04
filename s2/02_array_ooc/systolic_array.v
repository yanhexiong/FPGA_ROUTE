`timescale 1ns/1ps
// S2-02 参数化输出驻留脉动阵列（用于非工程 OOC 规模与频率扫描）。
// 模块名、参数与端口已给定，由实验者完成实现；规格见同目录 README.md。

module systolic_pe (
    input  wire               clk,
    input  wire               rst,
    input  wire               clear,
    input  wire signed [7:0]  a_in,
    input  wire signed [7:0]  b_in,
    output reg  signed [7:0]  a_out,
    output reg  signed [7:0]  b_out,
    output wire signed [31:0] acc
);
    // TODO：参考 S1-04 的 pe.v 完成本单元。
    // 1. 可使用 (* use_dsp = "yes" *) 属性提示综合工具将乘加映射到 DSP48E2。
    // 2. rst 为高时清零 a_out、b_out 与累加器；否则 a_out <= a_in、b_out <= b_in。
    // 3. rst || clear 为高时清零累加器；否则累加 a_in * b_in。

endmodule

module systolic_array #(
    parameter integer N = 4
) (
    input  wire                  clk,
    input  wire                  rst,
    input  wire                  clear,
    input  wire [8*N-1:0]        a_west,   // 第 row 行输入位于 a_west[8*row +: 8]
    input  wire [8*N-1:0]        b_north,  // 第 col 列输入位于 b_north[8*col +: 8]
    output wire [32*N*N-1:0]     c_out     // C[row][col] 位于 c_out[32*(row*N+col) +: 32]
);
    // TODO：
    // 1. 声明 N×N 网格的水平与垂直传递线网（例如 a[0:N-1][0:N]、b[0:N][0:N-1]）。
    // 2. 将 a_west 接入最左一列 a[row][0]，将 b_north 接入最上一行 b[0][col]。
    // 3. 使用两层 genvar 循环例化 N×N 个 systolic_pe，并将各单元 acc 接到 c_out。

endmodule
