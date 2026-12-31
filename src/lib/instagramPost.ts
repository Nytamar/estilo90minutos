import { siteConfig } from "../config/site";

/**
 * Gera a arte de post do Instagram (feed 4:5, 1080x1350) de uma camisa,
 * direto no navegador, usando canvas. Todo o desenho usa uma grade de
 * 380x475 "unidades" que é ampliada para 1080x1350.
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

const W = 380;
const H = 475;
const OUT_W = 1080;
const OUT_H = 1350;

const NAVY = "#0B1426";
const GOLD = "#E8B04A";
const SOFT = "#7F93B8";
const DISPLAY = 'Anton, "Bebas Neue", Impact, sans-serif';
const BODY = "Arial, Helvetica, sans-serif";

function money(value: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
    .format(value)
    .replace(/\u00a0/g, " ");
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

function fontOf(px: number, family: string, bold = false): string {
  return `${bold ? "bold " : ""}${px}px ${family}`;
}

/** Largura do texto no tamanho/fonte informados. */
function widthOf(ctx: Ctx, text: string, px: number, family: string, bold = false): number {
  ctx.font = fontOf(px, family, bold);
  return ctx.measureText(text).width;
}

/** Escreve o texto; se passar de maxW, diminui o tamanho da fonte até caber. */
function drawFit(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  maxW: number,
  px: number,
  family: string,
  bold = false,
) {
  const w = widthOf(ctx, text, px, family, bold);
  const size = w > maxW ? (px * maxW) / w : px;
  ctx.font = fontOf(size, family, bold);
  ctx.fillText(text, x, y);
}

function setSpacing(ctx: Ctx, px: number) {
  try {
    (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px}px`;
  } catch {
    /* navegador sem suporte a letterSpacing: segue sem espaçamento */
  }
}

/** Quebra o nome em até 2 linhas que caibam em maxW. */
function wrapTitle(ctx: Ctx, text: string, maxW: number, px: number): string[] {
  const words = text.toUpperCase().split(/\s+/).filter(Boolean);
  const measure = (t: string) => widthOf(ctx, t, px, DISPLAY);
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    const test = cur ? `${cur} ${word}` : word;
    if (cur && measure(test) > maxW) {
      lines.push(cur);
      cur = word;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length <= 2) return lines;
  let second = lines.slice(1).join(" ");
  while (second.length > 1 && measure(`${second}…`) > maxW) {
    second = second.slice(0, -1).trimEnd();
  }
  return [lines[0] ?? "", `${second}…`];
}

export function drawInstagramPost(
  ctx: Ctx,
  data: InstagramPostData,
  image: PostImage | null,
  imageIsCutout: boolean,
  drawImage: (x: number, y: number, w: number, h: number) => void,
) {
  const k = OUT_W / W;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.textBaseline = "alphabetic";

  // fundo
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, W, H);

  // palavra gigante do clube (fica parcialmente escondida pela faixa dourada)
  if (data.backdropWord) {
    ctx.fillStyle = "#14264D";
    ctx.textAlign = "center";
    setSpacing(ctx, 0);
    const word = data.backdropWord.toUpperCase();
    const natural = widthOf(ctx, word, 96, DISPLAY);
    const size = Math.max(44, Math.min(112, (96 * 350) / natural));
    ctx.font = fontOf(size, DISPLAY);
    ctx.fillText(word, 190, 172);
  }

  // faixa dourada diagonal
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(205, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, 288);
  ctx.lineTo(118, 288);
  ctx.closePath();
  ctx.fill();

  // cabeçalho
  ctx.fillStyle = GOLD;
  roundRectPath(ctx, 18, 14, 24, 24, 3);
  ctx.fill();
  ctx.fillStyle = NAVY;
  ctx.font = fontOf(11, BODY, true);
  ctx.textAlign = "center";
  setSpacing(ctx, 0);
  ctx.fillText(siteConfig.shortName, 30, 30);
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "left";
  setSpacing(ctx, 2);
  ctx.fillText(siteConfig.name.toUpperCase(), 50, 31);
  ctx.fillStyle = NAVY;
  ctx.textAlign = "right";
  setSpacing(ctx, 1.5);
  ctx.fillText(data.preOrder ? "SOB ENCOMENDA" : "PRONTA ENTREGA", 362, 31);
  setSpacing(ctx, 0);

  // foto da peça (grande, levemente inclinada)
  if (image) {
    const bw = 262;
    const bh = 230;
    ctx.save();
    ctx.translate(195, 180);
    ctx.rotate((-6 * Math.PI) / 180);
    const scale = Math.min(bw / image.width, bh / image.height);
    const dw = image.width * scale;
    const dh = image.height * scale;
    const dx = -dw / 2;
    const dy = -dh / 2;
    if (!imageIsCutout) {
      // foto com fundo: sombra + cantos arredondados, pra não ficar um retângulo seco
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      roundRectPath(ctx, dx + 5, dy + 7, dw, dh, 10);
      ctx.fill();
      ctx.save();
      roundRectPath(ctx, dx, dy, dw, dh, 10);
      ctx.clip();
      drawImage(dx, dy, dw, dh);
      ctx.restore();
    } else {
      drawImage(dx, dy, dw, dh);
    }
    ctx.restore();
  }

  // título (até 2 linhas: branca + dourada); reduz a fonte se o nome for longo
  ctx.textAlign = "left";
  setSpacing(ctx, 0);
  let titlePx = 30;
  let lines = wrapTitle(ctx, data.name, 212, titlePx);
  for (const px of [30, 26, 22]) {
    titlePx = px;
    lines = wrapTitle(ctx, data.name, 212, px);
    const fits = lines.every((l) => widthOf(ctx, l, px, DISPLAY) <= 212);
    if (lines.length <= 2 && fits && !lines[lines.length - 1]?.endsWith("…")) break;
  }
  ctx.fillStyle = "#FFFFFF";
  if (lines[0]) drawFit(ctx, lines[0], 20, lines.length > 1 ? 338 : 352, 212, titlePx, DISPLAY);
  if (lines[1]) {
    ctx.fillStyle = GOLD;
    drawFit(ctx, lines[1], 20, 367, 212, titlePx, DISPLAY);
  }

  // tamanhos
  ctx.fillStyle = SOFT;
  ctx.font = fontOf(11, BODY);
  setSpacing(ctx, 2);
  ctx.fillText("TAMANHOS", 20, 392);
  setSpacing(ctx, 0);
  if (data.preOrder) {
    ctx.fillStyle = "#FFFFFF";
    drawFit(ctx, "TODOS OS TAMANHOS", 20, 414, 208, 13, BODY, true);
    ctx.fillStyle = SOFT;
    drawFit(ctx, "Sob encomenda · prazo de 25 a 30 dias", 20, 431, 208, 11, BODY);
  } else {
    const sizes = data.sizes.slice(0, 7);
    const gap = 6;
    const chipW = Math.min(34, (208 - gap * Math.max(sizes.length - 1, 0)) / Math.max(sizes.length, 1));
    ctx.font = fontOf(12, BODY, true);
    ctx.textAlign = "center";
    sizes.forEach((s, i) => {
      const x = 20 + i * (chipW + gap);
      if (s.available) {
        ctx.fillStyle = "#FFFFFF";
        roundRectPath(ctx, x, 400, chipW, 24, 3);
        ctx.fill();
        ctx.fillStyle = NAVY;
      } else {
        ctx.strokeStyle = "#3A4C74";
        ctx.lineWidth = 1;
        roundRectPath(ctx, x + 0.5, 400.5, chipW - 1, 23, 3);
        ctx.stroke();
        ctx.fillStyle = "#3A4C74";
      }
      ctx.fillText(s.size, x + chipW / 2, 417);
    });
  }

  // etiqueta de preço
  const onSale = data.salePrice != null && data.salePrice < data.price;
  const finalPrice = onSale ? (data.salePrice as number) : data.price;
  ctx.save();
  ctx.translate(301, 362);
  ctx.rotate((-3 * Math.PI) / 180);
  ctx.translate(-301, -362);
  ctx.fillStyle = GOLD;
  roundRectPath(ctx, 238, 322, 124, 82, 6);
  ctx.fill();
  ctx.fillStyle = NAVY;
  ctx.textAlign = "center";
  if (onSale) {
    const old = `de ${money(data.price)}`;
    ctx.font = fontOf(12, BODY);
    ctx.fillText(old, 300, 346);
    const ow = Math.min(ctx.measureText(old).width, 100);
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(300 - ow / 2, 342);
    ctx.lineTo(300 + ow / 2, 342);
    ctx.stroke();
  }
  drawFit(ctx, money(finalPrice), 300, onSale ? 390 : 375, 98, 36, DISPLAY);
  ctx.restore();

  // rodapé
  ctx.strokeStyle = "#22345C";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(20, 442);
  ctx.lineTo(360, 442);
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = fontOf(12, BODY, true);
  ctx.fillText(siteConfig.instagramHandle, 20, 462);
  ctx.textAlign = "right";
  ctx.fillStyle = GOLD;
  ctx.font = fontOf(11, BODY, true);
  setSpacing(ctx, 1.5);
  ctx.fillText("PEÇA PELO WHATSAPP", 360, 462);
  setSpacing(ctx, 0);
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
    document.fonts.load(`30px Anton`),
    document.fonts.load(`30px "Bebas Neue"`),
  ]).catch(() => undefined);

  const img = imageUrl ? await loadImage(imageUrl) : null;
  const cutout = img ? hasTransparentCorners(img) : false;

  const canvas = document.createElement("canvas");
  canvas.width = OUT_W;
  canvas.height = OUT_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Seu navegador não conseguiu gerar a imagem");

  drawInstagramPost(
    ctx,
    data,
    img ? { width: img.naturalWidth, height: img.naturalHeight } : null,
    cutout,
    (x, y, w, h) => {
      if (img) ctx.drawImage(img, x, y, w, h);
    },
  );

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
