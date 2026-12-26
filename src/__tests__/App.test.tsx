import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from '../App';
import { injectSampleExifIntoJpeg } from '../utils/exifParser';

function createFakeJpegWithExif(): File {
  const minimal = new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0x00, 0x04, 0xaa, 0xbb, 0xff, 0xd9]);
  const withExif = injectSampleExifIntoJpeg(minimal.buffer);
  return new File([withExif.buffer as ArrayBuffer], '测试照片.jpg', { type: 'image/jpeg' });
}

vi.mock('../utils/sampleGenerator', () => ({
  generateSamplePhotoFile: vi.fn(async () => createFakeJpegWithExif()),
}));

vi.mock('../utils/imageCompressor', () => ({
  readImageDimensions: vi.fn(async () => ({
    width: 1600,
    height: 1066,
    objectUrl: 'blob:mock-original',
  })),
  compressImageLocally: vi.fn(async () => ({
    blob: new Blob([new Uint8Array(120)], { type: 'image/webp' }),
    width: 1200,
    height: 800,
    outputExifRemaining: 0,
    durationMs: 12,
  })),
}));

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:mock-url');
  URL.revokeObjectURL = vi.fn();
});

describe('SuperAI 极速图压箱 Workbench', () => {
  it('renders minimalist empty state without fake pre-loaded items and shows brand icon', () => {
    render(<App />);
    expect(screen.getByText('SuperAI 极速图压箱')).toBeInTheDocument();
    expect(screen.getByText('暂无待处理图片')).toBeInTheDocument();
    const logo = screen.getByAltText('SuperAI 极速图压箱') as HTMLImageElement;
    expect(logo.getAttribute('src')).toBe('./superai-icon.svg');
  });

  it('opens settings modal with empty credential defaults, password inputs, and closes on Escape', () => {
    render(<App />);
    const settingsBtn = screen.getByRole('button', { name: '打开偏好设置' });
    fireEvent.click(settingsBtn);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    const serviceInput = screen.getByLabelText('本地服务地址') as HTMLInputElement;
    const modelBaseInput = screen.getByLabelText('智能命名接口地址') as HTMLInputElement;
    const accessKeyInput = screen.getByLabelText('访问密钥') as HTMLInputElement;
    const customTokenInput = screen.getByLabelText('扩展服务令牌') as HTMLInputElement;

    expect(serviceInput.value).toBe('');
    expect(modelBaseInput.value).toBe('');
    expect(accessKeyInput.value).toBe('');
    expect(customTokenInput.value).toBe('');
    expect(accessKeyInput.type).toBe('password');
    expect(customTokenInput.type).toBe('password');
    expect(serviceInput.placeholder).toBe('http://127.0.0.1:11434/v1');
    expect(modelBaseInput.placeholder).toBe('https://api.example.com/v1');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('loads sample photo, displays compare slider, strips EXIF/GPS privacy tags, and switches presets', async () => {
    render(<App />);
    const loadButtons = screen.getAllByRole('button', { name: /载入示例测试图/ });
    fireEvent.click(loadButtons[0]);

    await waitFor(() => {
      expect(screen.getByLabelText('拖动对比原图与压缩成品')).toBeInTheDocument();
    });

    expect(screen.getByText('拍摄隐私体检（EXIF / GPS 元数据）')).toBeInTheDocument();
    expect(screen.getByText('GPS 定位已清除')).toBeInTheDocument();
    expect(screen.getByText('GPS 拍摄纬度')).toBeInTheDocument();

    const presetBtn = screen.getByRole('button', { name: /电商主图均衡/ });
    fireEvent.click(presetBtn);
    await waitFor(() => {
      expect(screen.getByText(/已切换方案：电商主图均衡/)).toBeInTheDocument();
    });
  });
});
