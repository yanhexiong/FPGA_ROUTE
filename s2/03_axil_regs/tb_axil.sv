`timescale 1ns/1ps
// S2-03 验收 testbench：不得修改。
// 覆盖：复位默认值、AW 先到、W 先到、同拍、R/B 反压、部分与零 WSTRB、非法地址 SLVERR、读写并行与带未完成事务复位。
module tb_axil;
    reg aclk = 0;
    always #2 aclk = ~aclk;

    reg aresetn = 0;
    reg [15:0] s_axi_awaddr = 0, s_axi_araddr = 0;
    reg [2:0]  s_axi_awprot = 0, s_axi_arprot = 0;
    reg s_axi_awvalid = 0, s_axi_wvalid = 0, s_axi_bready = 0, s_axi_arvalid = 0, s_axi_rready = 0;
    wire s_axi_awready, s_axi_wready, s_axi_bvalid, s_axi_arready, s_axi_rvalid;
    reg [31:0] s_axi_wdata = 0;
    reg [3:0]  s_axi_wstrb = 0;
    wire [31:0] s_axi_rdata;
    wire [1:0]  s_axi_bresp, s_axi_rresp;

    axil_adder_regs dut (.*);

    integer writes = 0, reads = 0, aw_count = 0, w_count = 0, ar_count = 0;
    localparam [1:0] OK = 2'b00, ERR = 2'b10;

    always #10000 $fatal(1, "FAIL: simulation timeout (check valid/ready handshake deadlock)");

    always @(posedge aclk)
        if (aresetn) begin
            if (s_axi_awready && s_axi_awvalid) aw_count <= aw_count + 1;
            if (s_axi_wready  && s_axi_wvalid)  w_count  <= w_count  + 1;
            if (s_axi_arready && s_axi_arvalid) ar_count <= ar_count + 1;
            if (s_axi_bready  && s_axi_bvalid)  writes   <= writes   + 1;
            if (s_axi_rready  && s_axi_rvalid)  reads    <= reads    + 1;
        end

    task automatic aw(input [15:0] addr, input integer delay_cycles);
        repeat (delay_cycles) @(negedge aclk);
        s_axi_awaddr  = addr;
        s_axi_awvalid = 1;
        do @(posedge aclk); while (!s_axi_awready);
        @(negedge aclk);
        s_axi_awvalid = 0;
    endtask

    task automatic w(input [31:0] data, input [3:0] strb, input integer delay_cycles);
        repeat (delay_cycles) @(negedge aclk);
        s_axi_wdata  = data;
        s_axi_wstrb  = strb;
        s_axi_wvalid = 1;
        do @(posedge aclk); while (!s_axi_wready);
        @(negedge aclk);
        s_axi_wvalid = 0;
    endtask

    task automatic ar(input [15:0] addr);
        s_axi_araddr  = addr;
        s_axi_arvalid = 1;
        do @(posedge aclk); while (!s_axi_arready);
        @(negedge aclk);
        s_axi_arvalid = 0;
    endtask

    task automatic b(input [1:0] resp, input integer stall);
        while (!s_axi_bvalid) @(negedge aclk);
        repeat (stall + 1) begin
            if (!s_axi_bvalid || s_axi_bresp !== resp || s_axi_awready || s_axi_wready)
                $fatal(1, "FAIL: unexpected B response or early AW/W ready before B handshake");
            @(negedge aclk);
        end
        s_axi_bready = 1;
        @(negedge aclk);
        s_axi_bready = 0;
        if (s_axi_bvalid) $fatal(1, "FAIL: s_axi_bvalid stayed high after B handshake");
    endtask

    task automatic r(input [31:0] data, input [1:0] resp, input integer stall);
        while (!s_axi_rvalid) @(negedge aclk);
        repeat (stall + 1) begin
            if (!s_axi_rvalid || s_axi_rdata !== data || s_axi_rresp !== resp || s_axi_arready)
                $fatal(1, "FAIL: R mismatch got %h/%b expected %h/%b", s_axi_rdata, s_axi_rresp, data, resp);
            @(negedge aclk);
        end
        s_axi_rready = 1;
        @(negedge aclk);
        s_axi_rready = 0;
        if (s_axi_rvalid) $fatal(1, "FAIL: s_axi_rvalid stayed high after R handshake");
    endtask

    task automatic wr(input [15:0] addr, input [31:0] data, input [3:0] strb,
                      input integer ad, wd, input [1:0] resp);
        fork
            aw(addr, ad);
            w(data, strb, wd);
        join
        b(resp, 4);
    endtask

    task automatic rd(input [15:0] addr, input [31:0] data, input [1:0] resp);
        ar(addr);
        r(data, resp, 5);
    endtask

    initial begin
        $dumpfile("wave.vcd");
        $dumpvars(0, tb_axil);

        repeat (3) @(negedge aclk);
        aresetn = 1;

        // 1. 复位默认值检查
        rd('h00, 'h465a0201, OK);
        rd('h08, 0, OK);
        rd('h0c, 0, OK);
        rd('h10, 0, OK);
        rd('h14, 0, OK);

        // 2. AW 先到、W 延迟 4 拍到达
        fork
            aw('h08, 0);
            begin
                repeat (4) @(negedge aclk);
                if (s_axi_bvalid) $fatal(1, "FAIL: s_axi_bvalid asserted before W arrived");
                w('h11223344, 'hf, 0);
            end
        join
        b(OK, 4);

        // 3. W 先到、AW 延迟 4 拍到达
        fork
            w('hffffffff, 4'hf, 0);
            begin
                repeat (4) @(negedge aclk);
                if (s_axi_bvalid) $fatal(1, "FAIL: s_axi_bvalid asserted before AW arrived");
                aw('h0c, 0);
            end
        join
        b(OK, 4);

        // 4. 部分 WSTRB 与零 WSTRB 写入
        wr('h08, 'hdeadbeef, 4'b0101, 0, 0, OK);
        wr('h08, 'hffffffff, 4'b0000, 0, 0, OK);
        rd('h08, 'h11ad33ef, OK);

        // 5. CTRL[0] 启动加法、CTRL[1] 清 done，以及 WSTRB[0] 门控检查
        wr('h04, 1, 4'b0010, 0, 0, OK);
        rd('h14, 0, OK);
        wr('h04, 1, 4'b0001, 0, 0, OK);
        rd('h10, 'h11ad33ee, OK);
        rd('h14, 1, OK);
        wr('h04, 2, 4'b0001, 0, 0, OK);
        rd('h14, 0, OK);
        wr('h04, 3, 4'b0001, 0, 0, OK);
        rd('h14, 1, OK);

        // 6. 非法访问检查：写只读寄存器、读只写寄存器、未对齐、越界偏移均须返回 SLVERR
        wr('h00, 123, 15, 0, 0, ERR);
        wr('h10, 123, 15, 0, 0, ERR);
        wr('h14, 123, 15, 0, 0, ERR);
        wr('h09, 123, 15, 0, 0, ERR);
        wr('h3c, 123, 15, 0, 0, ERR);
        rd('h04, 0, ERR);
        rd('h09, 0, ERR);
        rd('h3c, 0, ERR);
        wr('h0048, 123, 15, 0, 0, ERR);
        rd('h0040, 0, ERR);
        rd('hfffc, 0, ERR);

        // 7. 读写并发：先锁存读请求，写新值后再读回旧值，确认读通路不被后续写覆盖
        ar('h08);
        wr('h08, 3, 15, 0, 0, OK);
        r('h11ad33ef, OK, 6);
        rd('h08, 3, OK);
        if (aw_count != writes || w_count != writes || ar_count != reads)
            $fatal(1, "FAIL: channel handshake count mismatch");

        // 8. 带未完成事务的中途复位检查
        aw('h08, 0);
        aresetn = 0;
        repeat (2) @(negedge aclk);
        aresetn = 1;
        w(7, 15, 0);
        repeat (4) @(negedge aclk);
        if (s_axi_bvalid) $fatal(1, "FAIL: pending AW survived reset");

        aw('h0c, 0);
        ar('h08);
        while (!s_axi_bvalid) @(negedge aclk);
        aresetn = 0;
        repeat (2) @(negedge aclk);
        if (s_axi_rvalid || s_axi_bvalid || s_axi_awready || s_axi_wready || s_axi_arready)
            $fatal(1, "FAIL: valid/ready outputs not deasserted during reset");
        aresetn = 1;
        rd('h0c, 0, OK);
        rd('h10, 0, OK);
        rd('h14, 0, OK);

        $display("PASS AXI4-Lite AW-first W-first same-cycle WSTRB stalls reset; B=%0d R=%0d", writes, reads);
        $finish;
    end
endmodule
