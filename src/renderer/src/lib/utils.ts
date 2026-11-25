/**
 * [INPUT]: clsx 与 tailwind-merge。
 * [OUTPUT]: cn 类名合并函数。
 * [POS]: shadcn 基础组件的唯一 className 工具。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
