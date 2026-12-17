type Option = {
  image: string;
  count?: number;
  label?: string;
  prompt?: string;
};
export type Data = {
  question: string;
  expires: number;
  owner: boolean;
  picked: null | number;
  options: Option[];
};
export function percentages(data: Data) {
  const a = data.options[0].count ?? 0,
    b = data.options[1].count ?? 0;
  const total = a + b;
  const first = total ? Math.round((100 * a) / total) : 0;
  return { total, values: [first, total ? 100 - first : 0] };
}
export async function exportCard(data: Data, credit: string) {
  const c = document.createElement("canvas");
  c.width = 1440;
  c.height = 940;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#faf9f7";
  ctx.fillRect(0, 0, c.width, c.height);
  const { total, values } = percentages(data);
  function draw(str: string, x: number, y: number, size: number, max: number) {
    ctx.fillStyle = "#18181b";
    ctx.font = "600 " + size + "px Helvetica, sans-serif";
    let text = str;
    while (text && ctx.measureText(text).width > max - 18)
      text = text.slice(0, -1);
    ctx.fillText(text === str ? str : text + "…", x, y, max);
  }
  draw(
    "BlindUI   /   " + total + " " + (total === 1 ? "vote" : "votes"),
    65,
    82,
    30,
    900
  );
  draw(data.question, 65, 170, 52, 1300);
  for (let i = 0; i < 2; i++) {
    const item = data.options[i];
    const img = new Image();
    img.src = item.image;
    await img.decode();
    const x = 65 + i * 675;
    const k = Math.min(630 / img.width, 420 / img.height);
    ctx.fillStyle = "#eceae7";
    ctx.fillRect(x, 228, 630, 420);
    ctx.drawImage(
      img,
      x + (630 - img.width * k) / 2,
      228 + (420 - img.height * k) / 2,
      img.width * k,
      img.height * k
    );
    draw(item.label ?? "", x, 712, 32, 468);
    draw(values[i] + "%", x + 500, 712, 42, 130);
    ctx.fillStyle = "#e6e3e3";
    ctx.fillRect(x, 748, 630, 14);
    ctx.fillStyle = "#eb4991";
    ctx.fillRect(x, 748, (630 * values[i]) / 100, 14);
    draw(
      item.count + " " + (item.count === 1 ? "vote" : "votes"),
      x,
      810,
      26,
      500
    );
  }
  if (credit.trim()) draw(credit.trim(), 65, 897, 25, 1260);
  const a = document.createElement("a");
  a.download = "blindui-results.png";
  a.href = c.toDataURL("image/png");
  a.click();
}
