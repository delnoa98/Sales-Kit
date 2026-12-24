import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { C, ui } from './ui';

export type WebHandle = { run(js: string): void };
type Props = { url: string; bar?: boolean; inject?: string; onMessage?: (e: WebViewMessageEvent) => void; onLoaded?: () => void };

export const WebTab = forwardRef<WebHandle, Props>(function WebTab({ url, bar, inject, onMessage, onLoaded }, ref) {
  const web = useRef<WebView<{}>>(null);
  const [error, setError] = useState(false);
  const [back, setBack] = useState(false);
  useImperativeHandle(ref, () => ({ run: (js) => web.current?.injectJavaScript(js) }));
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <WebView<{}>
        ref={web}
        source={{ uri: url }}
        style={{ flex: 1, backgroundColor: C.bg }}
        injectedJavaScript={inject}
        onMessage={onMessage}
        onLoadEnd={onLoaded}
        onNavigationStateChange={(n) => setBack(n.canGoBack)}
        // Pages that open a new window stay in this tab instead of jumping out to Safari.
        setSupportMultipleWindows={false}
        sharedCookiesEnabled
        allowsBackForwardNavigationGestures
        allowsInlineMediaPlayback
        pullToRefreshEnabled={!!bar}
        startInLoadingState
        renderLoading={() => <ActivityIndicator style={StyleSheet.absoluteFill} color={C.go} size="large" />}
        onShouldStartLoadWithRequest={(r) => {
          if (/^(tel|sms|mailto|maps|facetime):/i.test(r.url)) { Linking.openURL(r.url).catch(() => {}); return false; }
          return /^(https?|about|blob|data):/i.test(r.url);
        }}
        onContentProcessDidTerminate={() => web.current?.reload()}
        onError={() => setError(true)}
        renderError={() => <View />}
      />
      {error && (
        <View style={s.error}>
          <Text style={ui.title}>Couldn't load this page</Text>
          <Text style={ui.dim}>Check your signal, then try again.</Text>
          <Pressable style={ui.btn} onPress={() => { setError(false); web.current?.reload(); }}><Text style={ui.btnText}>Try again</Text></Pressable>
        </View>
      )}
      {bar && (
        <View style={s.bar}>
          <Pressable style={s.tool} disabled={!back} onPress={() => web.current?.goBack()}><Text style={[ui.link, !back && { color: C.line }]}>‹ Back</Text></Pressable>
          <Pressable style={s.tool} onPress={() => web.current?.injectJavaScript(`location.href=${JSON.stringify(url)};true;`)}><Text style={ui.link}>Home</Text></Pressable>
          <Pressable style={s.tool} onPress={() => web.current?.reload()}><Text style={ui.link}>Reload</Text></Pressable>
        </View>
      )}
    </View>
  );
});
const s = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  tool: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  error: { ...StyleSheet.absoluteFill, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 30 },
});
