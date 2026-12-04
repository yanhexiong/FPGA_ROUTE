# make        对 DEPTH=1,7,8 依次编译并运行 AXI4-Stream 帧缓冲仿真
# make wave   以 DEPTH=8 跑仿真并用 GTKWave 打开 wave.vcd
# make clean  清理仿真产物
SRC    = axis_frame_fifo.v tb_axis.sv
DEPTHS = 1 7 8

sim: $(SRC)
	@for d in $(DEPTHS); do \
		iverilog -g2012 -Wall -s tb_axis -P "tb_axis.DEPTH=$$d" -o "sim_$$d" $(SRC) && \
		vvp "sim_$$d" | tee "sim_$$d.log" && \
		grep -q "^PASS AXIS depth=$$d " "sim_$$d.log" || exit 1; \
	done

wave: $(SRC)
	iverilog -g2012 -Wall -s tb_axis -P "tb_axis.DEPTH=8" -o sim_8 $(SRC)
	vvp sim_8
	gtkwave wave.vcd &

clean:
	rm -f sim_* wave.vcd

.PHONY: sim wave clean
