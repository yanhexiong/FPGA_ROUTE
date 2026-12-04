/*
 * S2-03 FZ5D 裸机 MMIO 验证程序（Vitis standalone）。
 * 规格见同目录 README.md「第二步」。TODO 处由实验者完成。
 *
 * 在 Vitis 中的用法：导入 S2-03 导出的 XSA 创建 Platform 与应用工程（如 hello_world 模板），
 * 将模板中的主源文件替换为本文件。
 */
#include "xil_io.h"
#include "xil_printf.h"
#include "xparameters.h"

/* 若 xparameters.h 中的设备实例名不同，请对照该文件确认基地址宏（如 XPAR_ADDER_0_BASEADDR） */
#ifndef XPAR_ADDER_0_BASEADDR
#define XPAR_ADDER_0_BASEADDR 0xA0000000U
#endif
#define BASE ((UINTPTR)XPAR_ADDER_0_BASEADDR)

enum {
    REG_ID_VERSION = 0x00,
    REG_CTRL       = 0x04,
    REG_OPERAND_A  = 0x08,
    REG_OPERAND_B  = 0x0c,
    REG_RESULT     = 0x10,
    REG_STATUS     = 0x14
};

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
    /* TODO 1：读回 REG_ID_VERSION 并用 check() 校验是否为 0x465a0201U；
     *         向 REG_CTRL 写 2U 清除 done，并校验 REG_STATUS 为 0U。
     */

    /* TODO 2：写入 OPERAND_A = 0x11223344U、OPERAND_B = 0xFFFFFFFFU；
     *         使用 Xil_Out8(BASE + REG_OPERAND_A, 0xDEU) 测试小端序下最低字节的 WSTRB 部分写，
     *         再读回 REG_OPERAND_A 校验是否为 0x112233DEU。
     */

    /* TODO 3：向 REG_CTRL 写 1U 触发加法，校验 REG_STATUS 为 1U 且 REG_RESULT 为 0x112233DDU；
     *         随后向 REG_CTRL 写 2U 清除 done，再校验 REG_STATUS 为 0U。
     */

    xil_printf("PASS FZ5D AXI4-Lite adder\r\n");
    return 0;
}
