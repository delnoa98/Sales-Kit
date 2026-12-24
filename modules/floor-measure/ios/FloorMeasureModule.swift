import ARKit
import ExpoModulesCore

public class FloorMeasureModule: Module {
  public func definition() -> ModuleDefinition {
    Name("FloorMeasure")

    Property("isSupported") {
      ARWorldTrackingConfiguration.isSupported
    }

    View(FloorMeasureView.self) {
      Events("onChange")

      AsyncFunction("addCorner") { (view: FloorMeasureView) -> Bool in
        view.addCorner()
      }.runOnQueue(.main)

      AsyncFunction("undo") { (view: FloorMeasureView) in
        view.undo()
      }.runOnQueue(.main)

      AsyncFunction("reset") { (view: FloorMeasureView) in
        view.reset()
      }.runOnQueue(.main)
    }
  }
}
