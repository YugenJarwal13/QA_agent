import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { ExternalLink, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { FlatList, Platform, ScrollView, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton, Text } from '@/components/ui';
import type { RootStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ScreenshotViewer'>;

export function ScreenshotViewerScreen({ route, navigation }: Props) {
  const { urls, index, title } = route.params;
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState(index);
  const onViewable = useRef(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    const first = viewableItems[0];
    if (first?.index != null) setCurrent(first.index);
  }).current;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <FlatList
        data={urls}
        horizontal
        pagingEnabled
        initialScrollIndex={index}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        keyExtractor={(u) => u}
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        renderItem={({ item }) => (
          <ScrollView
            style={{ width, height }}
            contentContainerStyle={styles.page}
            maximumZoomScale={Platform.OS === 'ios' ? 4 : 1}
            minimumZoomScale={1}
            centerContent
            showsVerticalScrollIndicator={false}
          >
            <Image
              source={{ uri: item }}
              style={{ width, height: height - insets.top - insets.bottom - 120 }}
              contentFit="contain"
              transition={150}
              accessibilityLabel={`Screenshot ${urls.indexOf(item) + 1} of ${urls.length}`}
            />
          </ScrollView>
        )}
      />
      <View style={[styles.top, { paddingTop: insets.top + 6 }]}>
        <IconButton icon={X} accessibilityLabel="Close" color="#FFFFFF" onPress={() => navigation.goBack()} />
        <View style={styles.titleWrap}>
          {title ? (
            <Text variant="calloutMedium" color="#FFFFFF" numberOfLines={1}>
              {title}
            </Text>
          ) : null}
          <Text variant="caption" color="#9AA3B5" tabular>
            {current + 1} / {urls.length}
          </Text>
        </View>
        <IconButton
          icon={ExternalLink}
          accessibilityLabel="Open original image"
          color="#FFFFFF"
          onPress={() => WebBrowser.openBrowserAsync(urls[current] as string).catch(() => undefined)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#05070B' },
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  top: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, backgroundColor: 'rgba(5,7,11,0.6)', paddingBottom: 8 },
  titleWrap: { flex: 1, alignItems: 'center' },
});
