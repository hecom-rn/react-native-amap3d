import { PureComponent } from "react";
import { findNodeHandle, UIManager } from "react-native";
// 新架构（Fabric）下原生自定义事件名归一化为 topXxx 分发，而 JS 事件注册表
// 缺少本库事件的 dispatch 配置，首次事件分发即抛
// "Unsupported top level event type \"topLocation\" dispatched"（Sentry 41307）。
// 所有组件都继承本基类，在此统一补注册，保证任何组件加载链路都会执行。
import installFabricEventCompat from "./fabric-event-compat";

installFabricEventCompat();

export default class Component<P, S = {}> extends PureComponent<P, S> {
  /**
   * 原生 View 名称，继承时必须指定
   */
  name = "";
  mounted = false;

  componentDidMount() {
    this.mounted = true;
  }

  componentWillUnmount() {
    this.mounted = false;
  }

  /**
   * 调用原生方法
   */
  invoke(name: string, params?: any[]) {
    if (!this.mounted) return;

    const handle = findNodeHandle(this);
    if (handle) {
      const command = UIManager.getViewManagerConfig(this.name).Commands[name];
      UIManager.dispatchViewManagerCommand(handle, command, params);
    }
  }
}
