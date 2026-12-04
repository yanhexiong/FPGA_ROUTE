`timescale 1ns/1ps
// S2-02 验收 testbench：不得修改。
// 用法由 Makefile 管理，支持通过 -P tb.N=<值> 覆盖阵列维数。
module tb;
    parameter integer N = 4;
    reg clk = 0;
    always #2 clk = ~clk;

    reg rst = 1;
    reg clear = 0;
    reg [8*N-1:0] a_west = 0;
    reg [8*N-1:0] b_north = 0;
    wire [32*N*N-1:0] c_out;

    systolic_array #(.N(N)) dut (
        .clk(clk),
        .rst(rst),
        .clear(clear),
        .a_west(a_west),
        .b_north(b_north),
        .c_out(c_out)
    );

    reg signed [7:0] a [0:N-1][0:N-1];
    reg signed [7:0] b [0:N-1][0:N-1];
    integer i, j, k, t, trial, expected, seed;

    initial begin
        if ($test$plusargs("WAVE")) begin
            $dumpfile("wave.vcd");
            $dumpvars(0, tb);
        end

        seed = 42;
        repeat (2) @(negedge clk);
        if (c_out !== 0) $fatal(1, "FAIL: c_out must be 0 after reset");
        rst = 0;

        for (trial = 0; trial < 12; trial = trial + 1) begin
            for (i = 0; i < N; i = i + 1)
                for (j = 0; j < N; j = j + 1) begin
                    a[i][j] = trial == 0 ? -128 : $random(seed);
                    b[i][j] = trial == 0 ? -128 : $random(seed);
                end

            clear = 1;
            a_west = 0;
            b_north = 0;
            @(negedge clk);
            if (c_out !== 0) $fatal(1, "FAIL: c_out must be 0 after clear");
            clear = 0;

            for (t = 0; t < 3*N-2; t = t + 1) begin
                for (i = 0; i < N; i = i + 1) begin
                    k = t - i;
                    a_west[8*i +: 8]  = (k >= 0 && k < N) ? a[i][k] : 8'sd0;
                    b_north[8*i +: 8] = (k >= 0 && k < N) ? b[k][i] : 8'sd0;
                end
                @(negedge clk);
            end

            for (i = 0; i < N; i = i + 1)
                for (j = 0; j < N; j = j + 1) begin
                    expected = 0;
                    for (k = 0; k < N; k = k + 1)
                        expected = expected + a[i][k] * b[k][j];
                    if ($signed(c_out[32*(i*N+j) +: 32]) !== expected)
                        $fatal(1, "FAIL trial=%0d row=%0d col=%0d expected=%0d got=%0d",
                            trial, i, j, expected, $signed(c_out[32*(i*N+j) +: 32]));
                end
        end

        $display("PASS N=%0d matrices=%0d cells=%0d", N, trial, trial*N*N);
        $finish;
    end
endmodule
