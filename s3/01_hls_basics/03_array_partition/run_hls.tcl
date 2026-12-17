# S3-01 实验 3：ARRAY_PARTITION 对照脚本（FZ5D xczu5ev-sfvc784-1-i, 4 ns / 250 MHz）
#
# 用法（在当前目录执行）：
#   ../../../setup/vivado-env.sh vitis_hls -f run_hls.tcl
#

open_project -reset proj_array_partition

add_files array_partition.cpp
add_files -tb tb_array_partition.cpp

set_top array_partition

# ==============================================================================
# Solution 1：无分区基线（显式关闭自动分区，将 buf 绑定为单块双口 BRAM）
# ==============================================================================
open_solution -reset sol_base
set_part {xczu5ev-sfvc784-1-i}
create_clock -period 4 -name default

# 关键设置：关闭 Vitis HLS 2023.1 的自动数组分区，避免工具悄悄拆分 buf 掩盖端口冲突
config_array_partition -throughput_driven off
set_directive_bind_storage -type ram_2p -impl bram array_partition buf

csim_design
csynth_design
cosim_design

# ==============================================================================
# Solution 2：数组分区优化版（由实验者补全 TODO 指令并对比 II、延迟与 BRAM）
# ==============================================================================
open_solution -reset sol_opt
set_part {xczu5ev-sfvc784-1-i}
create_clock -period 4 -name default

config_array_partition -throughput_driven off
set_directive_bind_storage -type ram_2p -impl bram array_partition buf

# TODO：在此对 buf 添加 ARRAY_PARTITION 指令，将 COMPUTE 循环 II 从 4 压到 1：
#   示例（循环交错切分 4 个双口 bank = 8 读口）：
#     set_directive_array_partition -type cyclic -factor 4 -dim 1 array_partition buf
#   进阶思考：试着把 -type cyclic 改成 -type block，观察为什么 II 依然卡在 4！

csynth_design
cosim_design

exit
