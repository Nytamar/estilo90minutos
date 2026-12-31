import { siteConfig } from "../config/site";

/**
 * Gera a arte de story do Instagram (1080x1920) de uma camisa, direto no
 * navegador, usando canvas. Usa a logo e as fontes do próprio site
 * (Anton, Bebas Neue e Barlow).
 */

export type InstagramPostData = {
  name: string;
  price: number;
  salePrice: number | null;
  /** Tamanhos da peça; available = tem estoque. */
  sizes: { size: string; available: boolean }[];
  /** Peça sob encomenda (mostra aviso em vez dos tamanhos em estoque). */
  preOrder: boolean;
  /** Palavra gigante ao fundo (nome do clube). Opcional. */
  backdropWord: string | null;
};

type Ctx = CanvasRenderingContext2D;
type PostImage = { width: number; height: number };

export type PostAssets = {
  photo: PostImage | null;
  /** Foto recortada (fundo transparente) — fica solta sobre o fundo. */
  photoIsCutout: boolean;
  drawPhoto: (x: number, y: number, w: number, h: number) => void;
  logo: PostImage | null;
  drawLogo: (sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number) => void;
};

const W = 1080;
const H = 1920;
const MARGIN = 70;

const GOLD = "#E8B04A";
const GOLD_SOFT = "#F3CF86";
const NAVY = "#070F22";
const SOFT = "#8FA0BF";
const MUTED = "#34476E";

const ANTON = 'Anton, "Bebas Neue", Impact, sans-serif';
const BEBAS = '"Bebas Neue", Anton, Impact, sans-serif';
const BODY = 'Barlow, "Helvetica Neue", Arial, sans-serif';

function money(value: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
    .format(value)
    .replace(/\u00a0/g, " ");
}

function fontOf(px: number, family: string, weight = ""): string {
  return `${weight ? `${weight} ` : ""}${px}px ${family}`;
}

function widthOf(ctx: Ctx, text: string, px: number, family: string, weight = ""): number {
  ctx.font = fontOf(px, family, weight);
  return ctx.measureText(text).width;
}

/** Escreve o texto; se passar de maxW, diminui a fonte até caber. */
function drawFit(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  maxW: number,
  px: number,
  family: string,
  weight = "",
) {
  const w = widthOf(ctx, text, px, family, weight);
  const size = w > maxW ? (px * maxW) / w : px;
  ctx.font = fontOf(size, family, weight);
  ctx.fillText(text, x, y);
}

/** Texto com espaçamento entre letras (funciona em qualquer navegador). */
function trackedWidth(ctx: Ctx, text: string, px: number, family: string, tracking: number): number {
  ctx.font = fontOf(px, family);
  let total = 0;
  for (const ch of text) total += ctx.measureText(ch).width;
  return total + tracking * Math.max(text.length - 1, 0);
}

function drawTracked(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  px: number,
  family: string,
  tracking: number,
  align: "left" | "right" | "center" = "left",
) {
  const total = trackedWidth(ctx, text, px, family, tracking);
  let cx = align === "left" ? x : align === "right" ? x - total : x - total / 2;
  ctx.font = fontOf(px, family);
  ctx.textAlign = "left";
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + tracking;
  }
}

function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Quebra o nome em até 2 linhas que caibam em maxW, equilibrando o tamanho
 * das duas (evita sobrar uma palavra sozinha na segunda linha).
 */
function wrapTitle(ctx: Ctx, text: string, maxW: number, px: number): string[] {
  const words = text.toUpperCase().split(/\s+/).filter(Boolean);
  const measure = (t: string) => widthOf(ctx, t, px, ANTON);
  const whole = words.join(" ");
  if (measure(whole) <= maxW) return [whole];

  let best: string[] | null = null;
  let bestScore = Infinity;
  for (let i = 1; i < words.length; i++) {
    const l1 = words.slice(0, i).join(" ");
    const l2 = words.slice(i).join(" ");
    const w1 = measure(l1);
    const w2 = measure(l2);
    if (w1 <= maxW && w2 <= maxW && Math.max(w1, w2) < bestScore) {
      bestScore = Math.max(w1, w2);
      best = [l1, l2];
    }
  }
  if (best) return best;

  // não coube em 2 linhas: primeira linha cheia, segunda cortada com reticências
  let first = "";
  let i = 0;
  for (; i < words.length; i++) {
    const test = first ? `${first} ${words[i]}` : (words[i] as string);
    if (first && measure(test) > maxW) break;
    first = test;
  }
  let second = words.slice(i).join(" ");
  while (second.length > 1 && measure(`${second}…`) > maxW) {
    second = second.slice(0, -1).trimEnd();
  }
  return second ? [first, `${second}…`] : [first];
}

export function drawInstagramPost(ctx: Ctx, data: InstagramPostData, assets: PostAssets) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  // ---------- fundo ----------
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#050B1A");
  bg.addColorStop(0.5, "#0B1B3D");
  bg.addColorStop(1, "#050B1A");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // brilho dourado atrás da camisa
  const glow = ctx.createRadialGradient(540, 660, 40, 540, 660, 640);
  glow.addColorStop(0, "rgba(232,176,74,0.36)");
  glow.addColorStop(1, "rgba(232,176,74,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // linhas de campo (círculo central + linha do meio)
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(540, 660, 300, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 660);
  ctx.lineTo(W, 660);
  ctx.stroke();

  // palavra gigante do clube, só contorno
  if (data.backdropWord) {
    const word = data.backdropWord.toUpperCase();
    const natural = widthOf(ctx, word, 200, ANTON);
    const size = Math.max(130, Math.min(380, (200 * 980) / natural));
    ctx.font = fontOf(size, ANTON);
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,255,255,0.025)";
    ctx.fillText(word, 540, 660 + size * 0.36);
    ctx.strokeStyle = "rgba(232,176,74,0.28)";
    ctx.lineWidth = 3;
    ctx.strokeText(word, 540, 660 + size * 0.36);
    ctx.textAlign = "left";
  }

  // ---------- cabeçalho: escudo da loja + selo ----------
  const logoH = 160;
  if (assets.logo) {
    // a logo tem o escudo na esquerda e o nome escrito na direita;
    // aqui usamos só o escudo (que já traz o nome da loja)
    const sw = assets.logo.width * 0.25;
    const sh = assets.logo.height;
    const dw = (logoH * sw) / sh;
    assets.drawLogo(0, 0, sw, sh, MARGIN, 215, dw, logoH);
  } else {
    ctx.fillStyle = "#FFFFFF";
    ctx.font = fontOf(62, ANTON);
    ctx.fillText(siteConfig.name.toUpperCase(), MARGIN, 300);
  }

  const status = data.preOrder ? "SOB ENCOMENDA" : "PRONTA ENTREGA";
  const statusW = trackedWidth(ctx, status, 34, BEBAS, 4);
  const pillW = statusW + 86;
  const pillX = W - MARGIN - pillW;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  roundRectPath(ctx, pillX, 263, pillW, 64, 32);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(pillX + 32, 295, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  drawTracked(ctx, status, pillX + 52, 307, 34, BEBAS, 4);

  // ---------- foto da peça ----------
  if (assets.photo) {
    const bw = 900;
    const bh = 580;
    const cy = 660;

    // sombra no "chão"
    ctx.save();
    ctx.translate(540, cy + bh / 2 + 22);
    ctx.scale(1, 0.1);
    const floor = ctx.createRadialGradient(0, 0, 0, 0, 0, 360);
    floor.addColorStop(0, "rgba(0,0,0,0.65)");
    floor.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = floor;
    ctx.fillRect(-360, -360, 720, 720);
    ctx.restore();

    const scale = Math.min(bw / assets.photo.width, bh / assets.photo.height);
    const dw = assets.photo.width * scale;
    const dh = assets.photo.height * scale;
    ctx.save();
    ctx.translate(540, cy);
    ctx.rotate((-5 * Math.PI) / 180);
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 50;
    ctx.shadowOffsetY = 26;
    if (assets.photoIsCutout) {
      assets.drawPhoto(-dw / 2, -dh / 2, dw, dh);
      ctx.shadowColor = "transparent";
    } else {
      // foto com fundo: cartão branco de cantos arredondados, com sombra
      ctx.fillStyle = "#FFFFFF";
      roundRectPath(ctx, -dw / 2, -dh / 2, dw, dh, 34);
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.save();
      roundRectPath(ctx, -dw / 2, -dh / 2, dw, dh, 34);
      ctx.clip();
      assets.drawPhoto(-dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    }
    ctx.restore();
  }

  // ---------- título ----------
  ctx.fillStyle = GOLD;
  roundRectPath(ctx, MARGIN, 982, 96, 10, 5);
  ctx.fill();

  const titleMax = W - MARGIN * 2;
  let titlePx = 100;
  let lines = wrapTitle(ctx, data.name, titleMax, titlePx);
  for (const px of [100, 88, 76, 64]) {
    titlePx = px;
    lines = wrapTitle(ctx, data.name, titleMax, px);
    if (lines.length <= 2 && !lines[lines.length - 1]?.endsWith("…")) break;
  }
  ctx.textAlign = "left";
  ctx.fillStyle = "#FFFFFF";
  if (lines[0]) drawFit(ctx, lines[0], MARGIN, lines.length > 1 ? 1094 : 1126, titleMax, titlePx, ANTON);
  if (lines[1]) {
    ctx.fillStyle = GOLD;
    drawFit(ctx, lines[1], MARGIN, 1094 + Math.round(titlePx * 1.04), titleMax, titlePx, ANTON);
  }

  // ---------- preço ----------
  const onSale = data.salePrice != null && data.salePrice < data.price;
  const finalPrice = onSale ? (data.salePrice as number) : data.price;
  const pct = onSale ? Math.round((1 - (data.salePrice as number) / data.price) * 100) : 0;
  const showBadge = onSale && pct >= 1;

  if (onSale) {
    const old = `de ${money(data.price)}`;
    ctx.fillStyle = SOFT;
    ctx.font = fontOf(40, BODY, "600");
    ctx.fillText(old, MARGIN, 1256);
    const ow = ctx.measureText(old).width;
    ctx.strokeStyle = SOFT;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(MARGIN - 4, 1242);
    ctx.lineTo(MARGIN + ow + 4, 1242);
    ctx.stroke();
  }
  const priceText = money(finalPrice);
  const spaceAt = priceText.indexOf(" ");
  const cur = spaceAt > 0 ? priceText.slice(0, spaceAt) : "R$";
  const digits = spaceAt > 0 ? priceText.slice(spaceAt + 1) : priceText;
  ctx.fillStyle = GOLD;
  ctx.font = fontOf(70, BEBAS);
  const curW = ctx.measureText(cur).width;
  ctx.fillText(cur, MARGIN, 1364);
  const priceMax = (showBadge ? 640 : 860) - curW - 16;
  drawFit(ctx, digits, MARGIN + curW + 16, 1404, priceMax, 150, ANTON);

  if (showBadge) {
    ctx.save();
    ctx.translate(880, 1328);
    ctx.rotate((-8 * Math.PI) / 180);
    ctx.strokeStyle = "rgba(232,176,74,0.5)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 112, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(0, 0, 98, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = NAVY;
    ctx.textAlign = "center";
    drawFit(ctx, `-${pct}%`, 0, 14, 150, 84, ANTON);
    drawTracked(ctx, "OFF", 0, 62, 38, BEBAS, 6, "center");
    ctx.restore();
    ctx.textAlign = "left";
  }

  // ---------- tamanhos ----------
  ctx.fillStyle = SOFT;
  drawTracked(ctx, "TAMANHOS", MARGIN, 1468, 30, BEBAS, 8);
  if (data.preOrder) {
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "left";
    drawFit(ctx, "TODOS OS TAMANHOS", MARGIN, 1522, 940, 58, BEBAS);
    ctx.fillStyle = SOFT;
    drawFit(ctx, "Sob encomenda · prazo de 25 a 30 dias", MARGIN, 1560, 940, 30, BODY, "600");
  } else {
    const sizes = data.sizes.slice(0, 7);
    const gap = 16;
    const n = Math.max(sizes.length, 1);
    const chipW = Math.min(112, (940 - gap * (n - 1)) / n);
    sizes.forEach((s, i) => {
      const x = MARGIN + i * (chipW + gap);
      if (s.available) {
        ctx.fillStyle = "#FFFFFF";
        roundRectPath(ctx, x, 1486, chipW, 72, 14);
        ctx.fill();
        ctx.fillStyle = NAVY;
      } else {
        ctx.strokeStyle = MUTED;
        ctx.lineWidth = 3;
        roundRectPath(ctx, x + 1.5, 1487.5, chipW - 3, 69, 13);
        ctx.stroke();
        ctx.fillStyle = MUTED;
      }
      drawTracked(ctx, s.size, x + chipW / 2, 1536, 46, BEBAS, 2, "center");
    });
  }

  // ---------- rodapé ----------
  ctx.strokeStyle = "rgba(232,176,74,0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN, 1596);
  ctx.lineTo(W - MARGIN, 1596);
  ctx.stroke();
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "left";
  ctx.font = fontOf(34, BODY, "700");
  ctx.fillText(siteConfig.instagramHandle, MARGIN, 1642);
  ctx.fillStyle = GOLD;
  drawTracked(ctx, "PEÇA PELO WHATSAPP", W - MARGIN, 1642, 34, BEBAS, 4, "right");
  ctx.textAlign = "left";
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Não foi possível carregar a foto da peça"));
    img.src = url;
  });
}

/** True se os cantos da foto são transparentes (PNG recortado, sem fundo). */
function hasTransparentCorners(img: HTMLImageElement): boolean {
  const size = 32;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const cx = c.getContext("2d");
  if (!cx) return false;
  cx.drawImage(img, 0, 0, size, size);
  const corners: [number, number][] = [
    [0, 0],
    [size - 1, 0],
    [0, size - 1],
    [size - 1, size - 1],
  ];
  return corners.every(([x, y]) => (cx.getImageData(x, y, 1, 1).data[3] ?? 255) < 20);
}

export async function renderInstagramPost(data: InstagramPostData, imageUrl: string | null): Promise<Blob> {
  await Promise.all([
    document.fonts.load("100px Anton"),
    document.fonts.load('40px "Bebas Neue"'),
    document.fonts.load("600 30px Barlow"),
    document.fonts.load("700 30px Barlow"),
  ]).catch(() => undefined);

  const photo = imageUrl ? await loadImage(imageUrl) : null;
  const logo = await loadImage(siteConfig.logo).catch(() => null);
  const cutout = photo ? hasTransparentCorners(photo) : false;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Seu navegador não conseguiu gerar a imagem");

  drawInstagramPost(ctx, data, {
    photo: photo ? { width: photo.naturalWidth, height: photo.naturalHeight } : null,
    photoIsCutout: cutout,
    drawPhoto: (x, y, w, h) => {
      if (photo) ctx.drawImage(photo, x, y, w, h);
    },
    logo: logo ? { width: logo.naturalWidth, height: logo.naturalHeight } : null,
    drawLogo: (sx, sy, sw, sh, dx, dy, dw, dh) => {
      if (logo) ctx.drawImage(logo, sx, sy, sw, sh, dx, dy, dw, dh);
    },
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Falha ao gerar a imagem"))), "image/png");
  });
}

export function buildInstagramCaption(opts: {
  name: string;
  price: number;
  salePrice: number | null;
  sizes: string[];
  preOrder: boolean;
  url: string;
}): string {
  const onSale = opts.salePrice != null && opts.salePrice < opts.price;
  const lines = [`${opts.name} 🔥`, ""];
  lines.push(onSale ? `💰 ${money(opts.salePrice as number)} (de ${money(opts.price)})` : `💰 ${money(opts.price)}`);
  lines.push(
    opts.preOrder
      ? "📏 Todos os tamanhos sob encomenda (prazo de 25 a 30 dias)"
      : opts.sizes.length > 0
        ? `📏 Tamanhos disponíveis: ${opts.sizes.join(", ")}`
        : "📏 Consulte os tamanhos",
  );
  lines.push("", `Peça pelo WhatsApp ou veja no site: ${opts.url}`);
  return lines.join("\n");
}
