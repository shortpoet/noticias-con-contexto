export function downloadJson(text: string, filename: string) {
  const link = document.createElement("a");
  const data = new Blob([text], { type: "application/json" });
  link.href = URL.createObjectURL(data);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
