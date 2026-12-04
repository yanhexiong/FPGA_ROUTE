`timescale 1ns/1ps
// S2-04 验收 testbench：不得修改。
// 用法由 Makefile 管理，支持通过 -P tb_axis.DEPTH=<值> 测试 DEPTH=1、7、8 等配置。
module tb_axis;
    parameter DEPTH = 8;
    localparam TOTAL = 468;

    reg aclk = 0;
    always #2 aclk = ~aclk;

    reg aresetn = 0;
    reg [31:0] s_axis_tdata = 0;
    reg [3:0]  s_axis_tkeep = 0;
    reg s_axis_tlast = 0, s_axis_tvalid = 0, m_axis_tready = 0;
    wire s_axis_tready, m_axis_tlast, m_axis_tvalid;
    wire [31:0] m_axis_tdata;
    wire [3:0]  m_axis_tkeep;

    axis_frame_fifo #(.DEPTH(DEPTH)) dut (.*);

    reg [36:0] source [0:TOTAL-1];
    integer sent = 0, received = 0, frames = 0, partial = 0;
    integer in_stalls = 0, out_stalls = 0, simultaneous = 0, adjacent = 0;
    integer pos, frame, beat, cycles, seed = 202601;
    reg previous_stall = 0, previous_end = 0, source_stalled = 0;
    reg [36:0] held;
    wire [36:0] output_beat = {m_axis_tlast, m_axis_tkeep, m_axis_tdata};

    always @(posedge aclk)
        if (aresetn) begin
            if (previous_stall && (!m_axis_tvalid || output_beat !== held))
                $fatal(1, "FAIL: TVALID/TDATA/TKEEP/TLAST changed under downstream backpressure");
            previous_stall <= m_axis_tvalid && !m_axis_tready;
            source_stalled <= s_axis_tvalid && !s_axis_tready;
            held <= output_beat;
            if (s_axis_tvalid && !s_axis_tready) in_stalls <= in_stalls + 1;
            if (m_axis_tvalid && !m_axis_tready) out_stalls <= out_stalls + 1;
            if (s_axis_tvalid && s_axis_tready) sent <= sent + 1;
            if (s_axis_tvalid && s_axis_tready && m_axis_tvalid && m_axis_tready)
                simultaneous <= simultaneous + 1;
            previous_end <= m_axis_tvalid && m_axis_tready && m_axis_tlast;
            if (m_axis_tvalid && m_axis_tready) begin
                if (received >= sent || output_beat !== source[received])
                    $fatal(1, "FAIL: beat %0d mismatch got %h expected %h",
                        received, output_beat, source[received]);
                received <= received + 1;
                if (m_axis_tlast) frames <= frames + 1;
                if (m_axis_tkeep != 4'hf) partial <= partial + 1;
                if (previous_end) adjacent <= adjacent + 1;
            end
        end else begin
            previous_stall <= 0;
            source_stalled <= 0;
            previous_end   <= 0;
        end

    initial begin
        $dumpfile("wave.vcd");
        $dumpvars(0, tb_axis);

        pos = 0;
        for (frame = 0; frame < 72; frame = frame + 1)
            for (beat = 0; beat <= frame % 12; beat = beat + 1) begin
                source[pos] = {beat == frame % 12, 4'hf, $random(seed)};
                if (beat == frame % 12) source[pos][35:32] = (1 << (1 + frame % 4)) - 1;
                pos = pos + 1;
            end
        if (pos != TOTAL) $fatal(1, "FAIL: invalid test sequence length");

        repeat (3) @(negedge aclk);
        if (m_axis_tvalid || s_axis_tready) $fatal(1, "FAIL: s_axis_tready and m_axis_tvalid must be 0 during reset");
        aresetn = 1;

        for (cycles = 0; received < TOTAL && cycles < 3000; cycles = cycles + 1) begin
            if (sent < TOTAL && (source_stalled || cycles < 80 || ($random(seed) & 3) != 0)) begin
                {s_axis_tlast, s_axis_tkeep, s_axis_tdata} = source[sent];
                s_axis_tvalid = 1;
            end else begin
                s_axis_tvalid = 0;
            end
            m_axis_tready = cycles >= 22 && (cycles < 80 || ($random(seed) & 3) != 0);
            @(negedge aclk);
        end

        if (received != TOTAL || frames != 72 || partial != 54 ||
            in_stalls == 0 || out_stalls == 0 || (DEPTH > 1 && (adjacent == 0 || simultaneous == 0)))
            $fatal(1, "FAIL: unfinished or insufficient coverage sent=%0d recv=%0d frames=%0d partial=%0d stalls=%0d/%0d adjacent=%0d",
                sent, received, frames, partial, in_stalls, out_stalls, adjacent);

        // 在下游反压状态下写入一拍，验证复位能否清空滞留帧
        {s_axis_tlast, s_axis_tkeep, s_axis_tdata} = source[0];
        m_axis_tready = 0;
        s_axis_tvalid = 1;
        @(negedge aclk);
        s_axis_tvalid = 0;
        if (!m_axis_tvalid) $fatal(1, "FAIL: queued beat did not appear at output under backpressure");

        aresetn = 0;
        repeat (2) @(negedge aclk);
        aresetn = 1;
        @(negedge aclk);
        if (m_axis_tvalid) $fatal(1, "FAIL: stale frame survived reset");

        $display("PASS AXIS depth=%0d beats=%0d frames=%0d partial=%0d stalls=%0d/%0d consecutive_frames=%0d",
            DEPTH, received, frames, partial, in_stalls, out_stalls, adjacent);
        $finish;
    end
endmodule
