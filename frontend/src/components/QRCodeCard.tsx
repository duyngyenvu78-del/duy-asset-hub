import React, { useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";

interface QRCodeCardProps {
  assetCode: string;
  assetName: string;
}

export const QRCodeCard: React.FC<QRCodeCardProps> = ({ assetCode, assetName }) => {
  const canvasRef = useRef<HTMLDivElement>(null);

  const handleDownload = () => {
    const canvas = canvasRef.current?.querySelector("canvas");
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = `QR-${assetCode}.png`;
    link.href = url;
    link.click();
  };

  return (
    <div className="border rounded-lg p-4 bg-white inline-flex flex-col items-center gap-2 shadow-sm">
      <div ref={canvasRef}>
        <QRCodeCanvas value={assetCode} size={148} level="M" />
      </div>
      <div className="text-sm font-semibold">{assetCode}</div>
      <div className="text-xs text-gray-500 max-w-[160px] truncate">{assetName}</div>
      <button
        type="button"
        onClick={handleDownload}
        className="mt-1 px-3 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700"
      >
        Tải ảnh QR
      </button>
    </div>
  );
};
