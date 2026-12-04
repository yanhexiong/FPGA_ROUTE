# make          对 N=4,8,12,16,24,32,36 跑一遍功能仿真
# make wave     以 N=4 跑仿真并用 GTKWave 打开 wave.vcd
# make ooc      调用 Vivado 执行非工程 OOC 规模与频点扫描并汇总（需已 source settings64.sh）
# make summary  仅重新解析 build/ 生成 results.csv 与 results.json
# make clean    清理仿真与 OOC 产物
SIM_NS    ?= 4 8 12 16 24 32 36
OOC_CASES ?= 4:4 8:4 12:4 16:4 24:4 32:4 36:4 32:2.5 32:2.0
BUILD_DIR  ?= build
VIVADO     ?= vivado
VIVADO_ENV ?= ../../setup/vivado-env.sh

sim: systolic_array.v tb_array.sv
	@mkdir -p "$(BUILD_DIR)"
	@for n in $(SIM_NS); do \
		iverilog -g2012 -Wall -s tb -P "tb.N=$$n" -o "$(BUILD_DIR)/tb_$$n.vvp" systolic_array.v tb_array.sv && \
		vvp "$(BUILD_DIR)/tb_$$n.vvp" > "$(BUILD_DIR)/sim_$$n.log" 2>&1 || { \
			cat "$(BUILD_DIR)/sim_$$n.log" >&2; exit 1; \
		}; \
		cat "$(BUILD_DIR)/sim_$$n.log" && \
		grep -q "^PASS N=$$n " "$(BUILD_DIR)/sim_$$n.log" || exit 1; \
	done

wave: systolic_array.v tb_array.sv
	@mkdir -p "$(BUILD_DIR)"
	iverilog -g2012 -Wall -s tb -P "tb.N=4" -o "$(BUILD_DIR)/tb_4.vvp" systolic_array.v tb_array.sv
	vvp "$(BUILD_DIR)/tb_4.vvp" +WAVE
	gtkwave wave.vcd &

ooc:
	@command -v "$(VIVADO)" >/dev/null 2>&1 || { echo "未找到 vivado，请先执行 source <Vivado>/settings64.sh"; exit 1; }
	@mkdir -p "$(BUILD_DIR)"
	@for pair in $(OOC_CASES); do \
		n=$${pair%%:*}; period=$${pair##*:}; \
		dir="$(BUILD_DIR)/n$${n}_$${period}"; \
		mkdir -p "$$dir" || exit; \
		rm -f "$$dir/exit_code" "$$dir/timing.kv" "$$dir/routed.dcp" || exit; \
		echo "=== Vivado OOC: N=$$n, period=$${period}ns ==="; \
		rc=0; \
		sh "$(VIVADO_ENV)" "$(VIVADO)" -mode batch -log "$$dir/vivado.log" -journal "$$dir/vivado.jou" \
			-source ooc.tcl -tclargs "$$n" "$$period" "$$dir" > "$$dir/console.log" 2>&1 || rc=$$?; \
		printf "%s\n" "$$rc" > "$$dir/exit_code" || exit; \
		if [ "$$rc" -ne 0 ]; then \
			tail -n 30 "$$dir/console.log" >&2; \
			exit "$$rc"; \
		fi; \
	done
	python3 summarize.py "$(BUILD_DIR)"

summary:
	python3 summarize.py "$(BUILD_DIR)"

clean:
	rm -rf $(BUILD_DIR) wave.vcd *.jou *.log

.PHONY: sim wave ooc summary clean
