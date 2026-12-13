import React, { useMemo } from 'react';
import {
  QrcodeOutlined,
  CopyOutlined,
  DownloadOutlined,
  LinkOutlined,
  PrinterOutlined,
  ShoppingOutlined,
  StarFilled,
} from '@ant-design/icons';
import { QRCode, Tag, Tooltip } from 'antd';
import { Product } from '../../../types/ecommerce.types';
import { useToast } from '../../../context/ToastContext';
import { AppModal } from 'shared-components';

export interface ProductQrModalProps {
  product: Product | null;
  open: boolean;
  onClose: () => void;
}

export const ProductQrModal: React.FC<ProductQrModalProps> = ({ product, open, onClose }) => {
  const { showToast } = useToast();

  const productViewUrl = useMemo(() => {
    if (!product) return '';
    const id = product._id || product.id || product.sku;
    return `${window.location.origin}/product/${encodeURIComponent(id)}`;
  }, [product]);

  const handleDownload = (elementId: string, filename: string) => {
    const container = document.getElementById(elementId);
    const canvas = container?.querySelector<HTMLCanvasElement>('canvas');
    if (canvas) {
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.download = `${filename}.png`;
      a.href = url;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('QR Code downloaded successfully as PNG!', 'success');
      return;
    }
    const svg = container?.querySelector<SVGElement>('svg');
    if (svg) {
      const svgData = new XMLSerializer().serializeToString(svg);
      const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);
      const a = document.createElement('a');
      a.download = `${filename}.svg`;
      a.href = svgUrl;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('QR Code downloaded successfully as SVG!', 'success');
      return;
    }
    showToast('Failed to download QR code image', 'error');
  };

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    showToast(`${label} copied to clipboard!`, 'success');
  };

  const handlePrint = () => {
    window.print();
  };

  if (!product) return null;

  const productImage = product.images?.[0] || '';
  const priceDisplay = product.salePrice ? product.salePrice.toFixed(2) : product.price.toFixed(2);

  return (
    <AppModal
      open={open}
      title={
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#0096C7] flex items-center justify-center text-base border border-sky-100">
            <QrcodeOutlined />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 leading-tight">
              Product QR Code
            </h3>
            <p className="text-[11px] text-slate-400 font-normal">
              Direct QR code for scanning and accessing this product
            </p>
          </div>
        </div>
      }
      onCancel={onClose}
      footer={null}
      width={360}
    >
      <div className="space-y-4 py-2 text-slate-700 font-['Poppins','Inter',sans-serif]">
        {/* QR Code Container */}
        <div className="flex justify-center">
          <div
            id="qr-container-product"
            className="p-3.5 bg-white rounded-xl border-2 border-sky-200/80 shadow-md inline-block"
          >
            <QRCode
              value={productViewUrl}
              size={200}
              icon={productImage || undefined}
              errorLevel="H"
              bordered={false}
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              handleDownload(
                'qr-container-product',
                `QR-Product-${product.sku || product.name.replace(/[^a-zA-Z0-9]/g, '-')}`
              )
            }
            className="flex-1 py-2 px-3 rounded-lg bg-[#0096C7] hover:bg-[#0083ae] active:bg-[#007096] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
          >
            <DownloadOutlined />
            <span>Download QR PNG</span>
          </button>

          <a
            href={productViewUrl}
            target="_blank"
            rel="noreferrer"
            className="py-2 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
            title="Test Product Link in New Tab"
          >
            <LinkOutlined />
            <span>Open</span>
          </a>
        </div>
      </div>
    </AppModal>
  );
};

export default ProductQrModal;
