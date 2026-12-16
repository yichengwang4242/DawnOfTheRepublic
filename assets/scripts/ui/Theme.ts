/**
 * Theme：20 世纪初欧洲政府办公室 / 档案 / 报纸风格的配色与字号。
 * 只使用平涂色块与细线：无渐变、无发光、无圆角。
 */
import { Color } from 'cc';

function hex(h: string, a = 255): Color {
    const c = new Color();
    Color.fromHEX(c, h);
    c.a = a;
    return c;
}

export const Theme = {
    /* 底色 */
    ink: hex('#141311'),          // 近黑（墨色）
    desk: hex('#2a2a27'),         // 深灰（办公桌）
    deskLight: hex('#34342f'),
    deskLine: hex('#4a4940'),
    green: hex('#2e4536'),        // 暗绿（台呢、档案夹）
    greenLight: hex('#3b5644'),
    red: hex('#6b2621'),          // 暗红（印章、警报）
    redLight: hex('#8a3a2f'),
    paper: hex('#e6d9b8'),        // 羊皮纸米黄
    paperDark: hex('#d4c49c'),
    paperLine: hex('#b9a77d'),
    copper: hex('#a8703f'),       // 铜色（标题、强调）
    copperLight: hex('#c58c55'),

    /* 文字 */
    textOnDark: hex('#e2d6b6'),
    textDim: hex('#9b9480'),
    textInk: hex('#2a2316'),
    textInkDim: hex('#6a5d44'),
    good: hex('#4f7a52'),
    goodOnDark: hex('#86b07f'),
    bad: hex('#8f2f25'),
    badOnDark: hex('#d0715d'),
    warn: hex('#b07a2c'),

    shade: hex('#000000', 150),
    shadeLight: hex('#000000', 90),

    /* 字体（Web 端按列表回退；小游戏端回退到系统默认字体） */
    serif: '"Songti SC","STSong","SimSun","Noto Serif SC","Noto Serif CJK SC","Source Han Serif SC",serif',
    sans: '"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif',

    /** 当前字号（设计单位）。手机布局下由 setCompactFonts 换成紧凑字号表 */
    fs: { tiny: 12, small: 14, body: 16, h3: 18, h2: 22, h1: 28, mast: 40 },
};

const FS_NORMAL = { tiny: 12, small: 14, body: 16, h3: 18, h2: 22, h1: 28, mast: 40 };
/* 手机：1 设计单位约 0.9 CSS 像素。最小字号提到 13（约 11.7px），标题收小以节省纵向空间 */
const FS_COMPACT = { tiny: 13, small: 14, body: 16, h3: 18, h2: 20, h1: 25, mast: 34 };

export function setCompactFonts(compact: boolean): void {
    Object.assign(Theme.fs, compact ? FS_COMPACT : FS_NORMAL);
}

export function withAlpha(c: Color, a: number): Color {
    return new Color(c.r, c.g, c.b, a);
}
