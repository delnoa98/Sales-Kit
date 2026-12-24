import ARKit
import ExpoModulesCore
import SceneKit

/// The first corner sets the floor height. Every later corner is where the crosshair meets that same flat floor,
/// which stays steadier across a big garage than asking ARKit to find the floor again each time.
/// A lone corner is not a shape, so area is only reported from three corners up.
public final class FloorMeasureView: ExpoView, ARSCNViewDelegate {
  let onChange = EventDispatcher()

  private let sceneView = ARSCNView()
  private var corners: [SIMD3<Float>] = []
  private var drawn: [SCNNode] = []
  private let reticle = SCNNode()
  private let guide = SCNNode()
  private var ready = false
  private var lastReport: TimeInterval = 0

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    sceneView.delegate = self
    sceneView.automaticallyUpdatesLighting = true
    addSubview(sceneView)

    let ring = SCNTorus(ringRadius: 0.06, pipeRadius: 0.006)
    ring.firstMaterial?.diffuse.contents = UIColor.white
    ring.firstMaterial?.lightingModel = .constant
    reticle.geometry = ring
    reticle.isHidden = true
    sceneView.scene.rootNode.addChildNode(reticle)
    sceneView.scene.rootNode.addChildNode(guide)
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    sceneView.frame = bounds
  }

  public override func didMoveToWindow() {
    super.didMoveToWindow()
    if window != nil {
      let config = ARWorldTrackingConfiguration()
      config.planeDetection = [.horizontal]
      sceneView.session.run(config)
      UIApplication.shared.isIdleTimerDisabled = true
    } else {
      sceneView.session.pause()
      UIApplication.shared.isIdleTimerDisabled = false
    }
  }

  // MARK: - Finding the floor

  private func aim() -> SIMD3<Float>? {
    let center = CGPoint(x: sceneView.bounds.midX, y: sceneView.bounds.midY)
    guard sceneView.bounds.width > 0,
      let query = sceneView.raycastQuery(from: center, allowing: .estimatedPlane, alignment: .horizontal)
    else { return nil }
    if let floor = corners.first?.y {
      guard query.direction.y < -0.02 else { return nil }
      let t = (floor - query.origin.y) / query.direction.y
      // Past 15 m a small wobble of the hand moves the point by feet, so don't accept it.
      guard t > 0, t < 15 else { return nil }
      return query.origin + query.direction * t
    }
    guard let hit = sceneView.session.raycast(query).first else { return nil }
    let c = hit.worldTransform.columns.3
    return SIMD3(c.x, c.y, c.z)
  }

  private var trackingGood: Bool {
    if case .normal? = sceneView.session.currentFrame?.camera.trackingState { return true }
    return false
  }

  public func renderer(_ renderer: SCNSceneRenderer, updateAtTime time: TimeInterval) {
    DispatchQueue.main.async { [weak self] in self?.tick(time) }
  }

  private func tick(_ time: TimeInterval) {
    let point = trackingGood ? aim() : nil
    reticle.isHidden = point == nil
    guide.childNodes.forEach { $0.removeFromParentNode() }
    if let point {
      reticle.simdPosition = point
      if let last = corners.last { guide.addChildNode(line(from: last, to: point, color: .white, radius: 0.004)) }
    }
    let nowReady = point != nil
    if nowReady != ready || time - lastReport > 0.25 {
      ready = nowReady
      lastReport = time
      report(aimAt: point)
    }
  }

  // MARK: - Corners

  func addCorner() -> Bool {
    guard trackingGood, let p = aim() else { return false }
    if let last = corners.last, simd_distance(last, p) < 0.1 { return false }
    corners.append(p)
    redraw()
    report(aimAt: p)
    return true
  }

  func undo() {
    _ = corners.popLast()
    redraw()
    report(aimAt: nil)
  }

  func reset() {
    corners.removeAll()
    redraw()
    report(aimAt: nil)
  }

  private func redraw() {
    drawn.forEach { $0.removeFromParentNode() }
    drawn.removeAll()
    for (i, p) in corners.enumerated() {
      let ball = SCNNode(geometry: SCNSphere(radius: 0.03))
      ball.geometry?.firstMaterial?.diffuse.contents = UIColor.systemGreen
      ball.geometry?.firstMaterial?.lightingModel = .constant
      ball.simdPosition = p
      drawn.append(ball)
      if i > 0 { drawn.append(line(from: corners[i - 1], to: p, color: .systemGreen, radius: 0.008)) }
    }
    if corners.count > 2, let first = corners.first, let last = corners.last {
      drawn.append(line(from: last, to: first, color: .systemYellow, radius: 0.006))
    }
    drawn.forEach { sceneView.scene.rootNode.addChildNode($0) }
  }

  private func line(from a: SIMD3<Float>, to b: SIMD3<Float>, color: UIColor, radius: CGFloat) -> SCNNode {
    let length = simd_distance(a, b)
    let node = SCNNode(geometry: SCNCylinder(radius: radius, height: CGFloat(length)))
    node.geometry?.firstMaterial?.diffuse.contents = color
    node.geometry?.firstMaterial?.lightingModel = .constant
    node.simdPosition = (a + b) / 2
    if length > 0.0001 {
      node.simdOrientation = simd_quatf(from: SIMD3(0, 1, 0), to: simd_normalize(b - a))
    }
    return node
  }

  /// Sends flat floor coordinates in meters; the app does the area math so it can be tested off the phone.
  private func report(aimAt point: SIMD3<Float>?) {
    var body: [String: Any] = [
      "ready": ready,
      "tracking": trackingGood,
      "corners": corners.map { ["x": Double($0.x), "z": Double($0.z)] },
    ]
    if let point, let last = corners.last { body["live"] = Double(simd_distance(last, point)) }
    onChange(body)
  }
}
