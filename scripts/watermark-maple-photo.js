#!/usr/bin/env node
"use strict";

// Acer Atlas: create a watermarked derivative without modifying the source photo.
// Usage:
// node scripts/watermark-maple-photo.js <photo> <original-logo> <output> "The Maple Nursery"

const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const AUTHOR = "The Maple Nursery";
const LOGO_WIDTH_RATIO = 0.25;
const EDGE_MARGIN_RATIO = 0.02;
const WHITE_PLATE_OPACITY = 0.5;
const MAX_OUTPUT_EDGE = 2400;

function fail(message) {
  console.error("Watermark niet aangemaakt: " + message);
  process.exitCode = 1;
}

function makeWhiteTransparent(raw, width, height, channels) {
  // Remove only the white background of the supplied logo. Preserve the original
  // red/black artwork and soften anti-aliased edges against the semi-transparent plate.
  for (let i = 0; i < width * height; i++) {
    const p = i * channels;
    const r = raw[p], g = raw[p + 1], b = raw[p + 2];
    const whiteness = Math.min(r, g, b);
    const alpha = 255 - whiteness;
    if (alpha <= 8) {
      raw[p + 3] = 0;
      continue;
    }
    const background = 255 - alpha;
    raw[p] = Math.max(0, Math.min(255, Math.round((r - background) * 255 / alpha)));
    raw[p + 1] = Math.max(0, Math.min(255, Math.round((g - background) * 255 / alpha)));
    raw[p + 2] = Math.max(0, Math.min(255, Math.round((b - background) * 255 / alpha)));
    raw[p + 3] = alpha;
  }
  return raw;
}

async function main() {
  const [photoPath, logoPath, outputPath, author] = process.argv.slice(2);
  if (!photoPath || !logoPath || !outputPath || !author) {
    throw new Error('Gebruik: node scripts/watermark-maple-photo.js <foto> <origineel-logo> <uitvoer> "The Maple Nursery"');
  }
  if (author !== AUTHOR) {
    throw new Error('Auteur moet exact "' + AUTHOR + '" zijn. Geen watermerk toegepast.');
  }
  for (const p of [photoPath, logoPath]) {
    if (!fs.existsSync(p)) throw new Error("Bestand niet gevonden: " + p);
  }
  const input = path.resolve(photoPath);
  const output = path.resolve(outputPath);
  if (input === output) throw new Error("Uitvoer mag de originele foto niet overschrijven.");
  if (fs.existsSync(output)) throw new Error("Uitvoer bestaat al; overschrijven is geblokkeerd: " + output);

  const photo = sharp(input, { failOn: "error" }).rotate();
  const photoMeta = await photo.metadata();
  if (!photoMeta.width || !photoMeta.height) throw new Error("Ongeldige foto.");

  const baseBuffer = await photo
    .resize({ width: MAX_OUTPUT_EDGE, height: MAX_OUTPUT_EDGE, fit: "inside", withoutEnlargement: true })
    .toBuffer();
  const baseMeta = await sharp(baseBuffer).metadata();
  const photoWidth = baseMeta.width;
  const photoHeight = baseMeta.height;

  const logoRaw = await sharp(logoPath).rotate().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const cleanLogoBuffer = await sharp(
    makeWhiteTransparent(logoRaw.data, logoRaw.info.width, logoRaw.info.height, logoRaw.info.channels),
    { raw: { width: logoRaw.info.width, height: logoRaw.info.height, channels: 4 } }
  ).png().toBuffer();

  const targetLogoWidth = Math.max(1, Math.round(photoWidth * LOGO_WIDTH_RATIO));
  const logoBuffer = await sharp(cleanLogoBuffer)
    .resize({ width: targetLogoWidth, fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer();
  const logoMeta = await sharp(logoBuffer).metadata();
  const pad = Math.max(6, Math.round(photoWidth * EDGE_MARGIN_RATIO));
  const plateWidth = logoMeta.width + pad * 2;
  const plateHeight = logoMeta.height + pad * 2;
  if (plateWidth >= photoWidth || plateHeight >= photoHeight) throw new Error("Logo is te groot voor deze foto.");

  const left = photoWidth - plateWidth - pad;
  const top = photoHeight - plateHeight - pad;
  const plate = Buffer.from(
    '<svg width="' + plateWidth + '" height="' + plateHeight + '" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#fff" fill-opacity="' + WHITE_PLATE_OPACITY + '"/></svg>'
  );

  await sharp(baseBuffer)
    .composite([
      { input: plate, left, top },
      { input: logoBuffer, left: left + pad, top: top + pad }
    ])
    .webp({ quality: 88, effort: 5 })
    .toFile(output);

  const result = await sharp(output).metadata();
  console.log(JSON.stringify({
    status: "created",
    author: AUTHOR,
    source: input,
    output,
    originalPreserved: true,
    outputFormat: "webp",
    width: result.width,
    height: result.height,
    logoWidthPercent: LOGO_WIDTH_RATIO * 100,
    whitePlateOpacityPercent: WHITE_PLATE_OPACITY * 100,
    position: "bottom-right"
  }, null, 2));
}

main().catch(error => fail(error.message));
