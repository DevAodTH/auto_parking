import { MAX_SLOT_ICON_BYTES } from "./slot-icons";

const ELEMENTS = new Set(["g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon"]);
const ATTRIBUTES = new Set(["d", "x", "y", "x1", "y1", "x2", "y2", "width", "height", "cx", "cy", "r", "rx", "ry", "points", "transform", "opacity", "fill-opacity", "stroke-opacity", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "fill-rule", "clip-rule", "vector-effect"]);

/** สร้าง SVG ใหม่จากรูปทรงที่อนุญาตเท่านั้น ไม่แทรกไฟล์อัปโหลดลง DOM ตรง ๆ */
export function sanitizeSlotSvg(source: string): { svg: string; body: string; viewBox: string } {
  if (new TextEncoder().encode(source).length > MAX_SLOT_ICON_BYTES) throw new Error("SVG ต้องมีขนาดไม่เกิน 64 KB");
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error("SVG ต้องไม่มี DTD หรือ Entity");
  const document = new DOMParser().parseFromString(source, "image/svg+xml");
  const root = document.documentElement;
  if (root.localName !== "svg" || document.querySelector("parsererror")) throw new Error("ไฟล์ SVG ไม่ถูกต้อง");
  const viewBox = root.getAttribute("viewBox") ?? `0 0 ${parseFloat(root.getAttribute("width") ?? "24")} ${parseFloat(root.getAttribute("height") ?? "24")}`;
  const bounds = viewBox.trim().split(/[\s,]+/).map(Number);
  if (bounds.length !== 4 || bounds.some((n) => !Number.isFinite(n)) || bounds[2] <= 0 || bounds[3] <= 0) throw new Error("SVG ต้องมี viewBox หรือขนาดที่ถูกต้อง");
  const output = document.implementation.createDocument("http://www.w3.org/2000/svg", "svg");
  const target = output.documentElement;
  target.setAttribute("viewBox", bounds.join(" "));

  function copy(from: Element, to: Element) {
    for (const attribute of Array.from(from.attributes)) {
      const name = attribute.name;
      if (name === "xmlns" || name.startsWith("xmlns:")) continue;
      if (/^on/i.test(name) || /url\s*\(|javascript:|https?:|data:/i.test(attribute.value) || ["href", "xlink:href", "style"].includes(name)) throw new Error("SVG ต้องเป็นรูปทรงล้วน ไม่มีสคริปต์ ลิงก์ รูปภาพ หรือ style");
      if (name === "fill" || name === "stroke") to.setAttribute(name, attribute.value === "none" ? "none" : "currentColor");
      else if (ATTRIBUTES.has(name)) to.setAttribute(name, attribute.value);
    }
    for (const child of Array.from(from.children)) {
      if (["title", "desc", "metadata"].includes(child.localName)) continue;
      if (!ELEMENTS.has(child.localName)) throw new Error("SVG รองรับเฉพาะรูปทรง เช่น path, rect และ circle");
      const element = output.createElementNS("http://www.w3.org/2000/svg", child.localName);
      copy(child, element);
      to.appendChild(element);
    }
  }
  copy(root, target);
  // SVG ที่ไม่ระบุ fill จะเป็นสีของ token ที่ component กำหนด
  if (!target.hasAttribute("fill")) target.setAttribute("fill", "currentColor");
  if (!target.children.length) throw new Error("SVG ต้องมีรูปทรงอย่างน้อยหนึ่งรูป");
  const svg = new XMLSerializer().serializeToString(target);
  return { svg, viewBox: bounds.join(" "), body: Array.from(target.children).map((child) => new XMLSerializer().serializeToString(child)).join("") };
}
