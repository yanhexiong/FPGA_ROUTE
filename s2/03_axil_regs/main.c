/*
 * S2-03 FZ5D 裸机 MMIO 验证程序（Vitis standalone，运行于 PS 端 ARM）。
 * 规格见同目录 README.md「第二步」，补全 main() 中的 3 处 TODO 即可。
 *
 * Vitis 使用方式：
 *   导入 Vivado 导出的 XSA 创建 Platform 与应用工程（如 hello_world 模板），
 *   将模板主源文件替换为本文件，编译后下载至 FZ5D 运行。
 */
#include "xil_io.h"     /* 提供 Xil_In32 / Xil_Out32 / Xil_Out8 等寄存器读写接口 */
#include "xil_printf.h" /* 轻量串口打印函数（输出至 J13 UART，115200 8N1） */
#include "xparameters.h"

/*
 * 外设基地址宏：导出 XSA 后自动生成于 xparameters.h。
 * 若 Block Design 中的模块实例名不是 adder_0，请核对 xparameters.h 中对应的
 * BASEADDR 宏名，或确认其地址与 Address Editor 中分配的 0xA0000000U 一致。
 */
#ifndef XPAR_ADDER_0_BASEADDR
#define XPAR_ADDER_0_BASEADDR 0xA0000000U
#endif
#define BASE ((UINTPTR)XPAR_ADDER_0_BASEADDR)

/* 6 个寄存器的字节偏移地址（与 axil_adder_regs.v 保持一致） */
enum {
    REG_ID_VERSION = 0x00, /* RO：固定硬件标识 0x465A0201 */
    REG_CTRL       = 0x04, /* WO：写 2 清 done，写 1 触发 A+B 并置 done */
    REG_OPERAND_A  = 0x08, /* RW：32 位加数 A（支持 Xil_Out8 单字节写） */
    REG_OPERAND_B  = 0x0c, /* RW：32 位加数 B（支持 Xil_Out8 单字节写） */
    REG_RESULT     = 0x10, /* RO：最近一次加法结果 */
    REG_STATUS     = 0x14  /* RO：bit[0] 为 done 标志（1=计算完成，0=未完成/已清除） */
};

/*
 * 寄存器校验函数：读取 BASE + offset 处的 32 位值并与 expected 比对。
 *   - 一致：返回 0
 *   - 不一致：通过串口打印 FAIL 及实际值/期望值，返回 1
 */
static int check(unsigned offset, u32 expected)
{
    u32 got = Xil_In32(BASE + offset);
    if (got == expected) {
        return 0;
    }
    xil_printf("FAIL offset=0x%02x got=0x%08x expected=0x%08x\r\n", offset, got, expected);
    return 1;
}

int main(void)
{
    /*
     * 提示：每次调用 check() 后均应检查返回值，非 0 时立即 return 1，
     * 例如：if (check(REG_ID_VERSION, 0x465a0201U)) return 1;
     * 避免某一步校验失败后程序仍继续执行并打印 PASS。
     */

    /* TODO 1（链路检查与状态清零）：
     *   1) 调用 check(REG_ID_VERSION, 0x465a0201U) 校验硬件版本寄存器；
     *   2) 调用 Xil_Out32(BASE + REG_CTRL, 2U) 清除 done 标志；
     *   3) 调用 check(REG_STATUS, 0U) 确认 STATUS 已清零。
     */

    /* TODO 2（整字写与单字节 WSTRB 部分写测试）：
     *   1) 使用 Xil_Out32 写入 REG_OPERAND_A = 0x11223344U、REG_OPERAND_B = 0xFFFFFFFFU；
     *   2) 使用 Xil_Out8(BASE + REG_OPERAND_A, 0xDEU) 仅改写最低字节（对应 wstrb[0] = 1）；
     *   3) 调用 check(REG_OPERAND_A, 0x112233DEU) 确认其余 3 个字节未被覆盖。
     */

    /* TODO 3（触发加法与清除 done 测试）：
     *   1) 使用 Xil_Out32(BASE + REG_CTRL, 1U) 触发计算；
     *   2) 校验 REG_STATUS == 1U 且 REG_RESULT == 0x112233DDU
     *      （注：32 位无符号加法 0x112233DE + 0xFFFFFFFF 溢出回绕，结果为 0x112233DD）；
     *   3) 再向 REG_CTRL 写入 2U 清除 done，并校验 REG_STATUS == 0U。
     */

    xil_printf("PASS FZ5D AXI4-Lite adder\r\n");
    return 0;
}
