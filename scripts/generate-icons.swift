import AppKit
import CoreGraphics
import Foundation

func renderPulseIcon(
  size: Int,
  paddingFraction: CGFloat,
  cornerRadiusFraction: CGFloat,
  withShadow: Bool,
  outputPath: String
) {
  let width = size
  let height = size
  let colorSpace = CGColorSpaceCreateDeviceRGB()
  guard let ctx = CGContext(
    data: nil,
    width: width,
    height: height,
    bitsPerComponent: 8,
    bytesPerRow: 0,
    space: colorSpace,
    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
  ) else {
    fatalError("Failed to create CGContext")
  }

  let s = CGFloat(size)
  let pad = s * paddingFraction
  let boxSize = s - pad * 2.0
  let rect = CGRect(x: pad, y: pad, width: boxSize, height: boxSize)
  let cornerRadius = boxSize * cornerRadiusFraction

  ctx.translateBy(x: 0, y: s)
  ctx.scaleBy(x: 1, y: -1)

  let roundedPath = CGPath(
    roundedRect: rect,
    cornerWidth: cornerRadius,
    cornerHeight: cornerRadius,
    transform: nil
  )

  if withShadow {
    ctx.saveGState()
    ctx.setShadow(
      offset: CGSize(width: 0, height: -s * 0.018),
      blur: s * 0.045,
      color: CGColor(red: 0.0, green: 0.16, blue: 0.22, alpha: 0.28)
    )
    ctx.addPath(roundedPath)
    ctx.setFillColor(CGColor(red: 0.024, green: 0.714, blue: 0.831, alpha: 1.0))
    ctx.fillPath()
    ctx.restoreGState()
  }

  ctx.saveGState()
  ctx.addPath(roundedPath)
  ctx.clip()

  let colors = [
    CGColor(red: 34.0 / 255.0, green: 211.0 / 255.0, blue: 238.0 / 255.0, alpha: 1.0),
    CGColor(red: 6.0 / 255.0, green: 182.0 / 255.0, blue: 212.0 / 255.0, alpha: 1.0),
    CGColor(red: 8.0 / 255.0, green: 145.0 / 255.0, blue: 178.0 / 255.0, alpha: 1.0),
  ] as CFArray
  let locations: [CGFloat] = [0.0, 0.58, 1.0]
  if let grad = CGGradient(colorsSpace: colorSpace, colors: colors, locations: locations) {
    ctx.drawLinearGradient(
      grad,
      start: CGPoint(x: rect.minX, y: rect.minY),
      end: CGPoint(x: rect.maxX, y: rect.maxY),
      options: []
    )
  }

  let sheenColors = [
    CGColor(red: 1.0, green: 1.0, blue: 1.0, alpha: 0.20),
    CGColor(red: 1.0, green: 1.0, blue: 1.0, alpha: 0.0),
  ] as CFArray
  if let sheen = CGGradient(colorsSpace: colorSpace, colors: sheenColors, locations: [0.0, 0.55]) {
    ctx.drawLinearGradient(
      sheen,
      start: CGPoint(x: rect.midX, y: rect.minY),
      end: CGPoint(x: rect.midX, y: rect.maxY),
      options: []
    )
  }
  ctx.restoreGState()

  let iconScale = (boxSize * 0.58) / 24.0
  let offsetX = rect.midX - 12.0 * iconScale
  let offsetY = rect.midY - 12.0 * iconScale

  let pts: [(CGFloat, CGFloat)] = [
    (22, 12),
    (18, 12),
    (15, 21),
    (9, 3),
    (6, 12),
    (2, 12),
  ]

  let linePath = CGMutablePath()
  for (i, p) in pts.enumerated() {
    let pt = CGPoint(x: offsetX + p.0 * iconScale, y: offsetY + p.1 * iconScale)
    if i == 0 {
      linePath.move(to: pt)
    } else {
      linePath.addLine(to: pt)
    }
  }

  ctx.saveGState()
  ctx.setStrokeColor(CGColor(red: 0.0, green: 16.0 / 255.0, blue: 20.0 / 255.0, alpha: 1.0))
  ctx.setLineWidth(2.45 * iconScale)
  ctx.setLineCap(.round)
  ctx.setLineJoin(.round)
  ctx.addPath(linePath)
  ctx.strokePath()
  ctx.restoreGState()

  guard let image = ctx.makeImage() else {
    fatalError("Failed to make CGImage")
  }
  let bitmapRep = NSBitmapImageRep(cgImage: image)
  guard let pngData = bitmapRep.representation(using: .png, properties: [:]) else {
    fatalError("Failed to encode PNG")
  }
  do {
    try pngData.write(to: URL(fileURLWithPath: outputPath))
  } catch {
    fatalError("Failed writing \(outputPath): \(error)")
  }
}

let args = CommandLine.arguments
let outDir = args.count > 1 ? args[1] : "."

renderPulseIcon(
  size: 1024,
  paddingFraction: 0.095,
  cornerRadiusFraction: 0.225,
  withShadow: true,
  outputPath: "\(outDir)/icon-macos.png"
)

renderPulseIcon(
  size: 1024,
  paddingFraction: 0.03,
  cornerRadiusFraction: 0.23,
  withShadow: false,
  outputPath: "\(outDir)/icon.png"
)

renderPulseIcon(
  size: 1024,
  paddingFraction: 0.0,
  cornerRadiusFraction: 0.0,
  withShadow: false,
  outputPath: "\(outDir)/icon-ios-fullbleed.png"
)

print("Generated master Pulse PNG icons in \(outDir)")
