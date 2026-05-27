import QRCode from 'qrcode'

export async function generateQRDataURL(token: string): Promise<string> {
  return QRCode.toDataURL(token, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 300,
  })
}
