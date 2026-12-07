// React Native 新架构（Fabric，RN 0.71+ / bridgeless）下，原生侧发出的自定义
// 事件名会被事件分发管线统一归一化为 topXxx（如 onLocation → topLocation）后
// 再交给 JS 渲染器；JS 渲染器分发事件时（ReactNativeBridgeEventPlugin.extractEvents）
// 按该归一化名在 ReactNativeViewConfigRegistry 的 customBubblingEventTypes /
// customDirectEventTypes 两张全局表里查找 dispatch 配置，查不到即抛
// "Unsupported top level event type \"topLocation\" dispatched"（fatal 闪退）。
//
// 本库是老架构 ViewManager 库（无 codegenConfig），在新架构 interop 下其导出的
// 事件常量不会进入上述全局表，导致 Android 进入考勤打卡页等地图页面时定位回调
// 一触发就闪退（Sentry 41307）。这里在模块加载时把本库全部原生自定义事件补注册
// 为 direct 事件：registrationName 与组件 props 上的回调名（onXxx）保持一致，
// 分发时仅通知挂载了对应回调的目标组件（direct 语义，不冒泡）。
// 幂等：已存在的注册不覆盖，重复加载无害。
import { customDirectEventTypes } from "react-native/Libraries/Renderer/shims/ReactNativeViewConfigRegistry";

// MapView.kt / Marker.kt 会 emit 的全部自定义事件（与各 Manager
// getExportedCustomBubblingEventTypeConstants 导出清单一致）
const events = [
  "onLocation", // 定位更新（MapView）
  "onLoad", // 地图加载完成（MapView）
  "onPress", // 点击地图 / Marker / Polyline / Circle / MultiPoint
  "onPressPoi", // 点击 POI（MapView）
  "onLongPress", // 长按地图（MapView）
  "onCameraMove", // 地图状态变化（MapView）
  "onCameraIdle", // 地图状态变化结束（MapView）
  "onCallback", // 原生方法回调（MapView.call，地图选点等）
  "onDrag", // Marker 拖拽
  "onDragStart", // Marker 拖拽开始
  "onDragEnd", // Marker 拖拽结束
];

// onLocation → topLocation：与 Fabric 事件管线的归一化规则一致
// （去掉 on 前缀、补 top 前缀、其余字符原样保留，onLocation → topLocation）
function toTopLevelType(name: string): string {
  return `top${name.slice(2)}`;
}

export default function installFabricEventCompat(): string[] {
  return events.filter((name) => {
    const topLevelType = toTopLevelType(name);
    if (customDirectEventTypes[topLevelType]) return false;
    customDirectEventTypes[topLevelType] = { registrationName: name };
    return true;
  });
}
