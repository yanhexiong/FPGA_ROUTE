# make        编译并运行 AXI4-Lite 从设备验收仿真
# make wave   运行仿真并用 GTKWave 打开 wave.vcd
# make clean  清理仿真产物
SRC = axil_adder_regs.v tb_axil.sv

sim: $(SRC)
	iverilog -g2012 -Wall -s tb_axil -o sim $(SRC)
	vvp sim

wave: sim
	gtkwave wave.vcd &

clean:
	rm -f sim wave.vcd

.PHONY: sim wave clean
