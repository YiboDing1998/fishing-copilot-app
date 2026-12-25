import React, { useState } from 'react';
import { Modal, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { TOOL_BUTTON_SIZE, ToolButton } from '@/components/ui/tool-button';
import { photoUrl, videoUrl, type PostPhoto } from '@/services/api/posts';
import { Block, Radius, Spacing, useTheme } from '@/theme';

// Photos and video are looked at on black, whatever the theme.
const BACKDROP = '#000000';

type Props = { photos: PostPhoto[]; /** The photo to open on; null keeps the viewer closed. */ index: number | null; title: string; onClose: () => void };

/**
 * A post's photos and video full screen: swipe sideways between them, pinch a photo to look closer, play the video
 * with the system's controls.
 */
export function MediaViewer({ photos, index, title, onClose }: Props) {
  return (
    <Modal visible={index !== null} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {index !== null ? <Pages photos={photos} first={index} title={title} onClose={onClose} /> : null}
    </Modal>
  );
}

/** The pager, made anew each time the viewer opens so it starts on the photo that was tapped. */
function Pages({ photos, first, title, onClose }: { photos: PostPhoto[]; first: number; title: string; onClose: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [page, setPage] = useState(first);
  // A video keeps clear of the close button and the home bar: the system player has its own buttons in its corners.
  const clear = { top: insets.top + Spacing.sm + TOOL_BUTTON_SIZE + Spacing.sm, bottom: insets.bottom };

  return (
    <View style={styles.root}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentOffset={{ x: first * width, y: 0 }}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
      >
        {photos.map((ph, i) =>
          ph.video ? (
            <VideoPage key={ph.id} video={ph} active={i === page} width={width} height={height} clear={clear} />
          ) : (
            <PhotoPage key={ph.id} photo={ph} title={title} width={width} height={height} />
          ),
        )}
      </ScrollView>
      <View style={[styles.top, { top: insets.top + Spacing.sm }]} pointerEvents="box-none">
        <ToolButton label={t('common.close')} onPress={onClose} outlined>
          <X size={22} color={colors.text} />
        </ToolButton>
        {photos.length > 1 ? (
          <View style={styles.count}>
            <AppText variant="caption" style={styles.countText}>
              {page + 1} / {photos.length}
            </AppText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/**
 * One photo, the whole of it on the screen. On iOS it sits in a zooming scroll view, so two fingers enlarge it up to
 * 4x. Android and the web show it without the pinch: their ScrollView cannot zoom. When the app ships for Android,
 * give this page a pinch gesture (react-native-gesture-handler).
 */
function PhotoPage({ photo, title, width, height }: { photo: PostPhoto; title: string; width: number; height: number }) {
  const picture = <Image source={photoUrl(photo)} style={{ width, height }} contentFit="contain" accessibilityLabel={title} />;
  if (Platform.OS !== 'ios') return <View style={{ width, height }}>{picture}</View>;
  return (
    <ScrollView
      style={{ width, height }}
      maximumZoomScale={4}
      minimumZoomScale={1}
      centerContent
      bouncesZoom
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
    >
      {picture}
    </ScrollView>
  );
}

/** The video: its poster until this page is the open one, then the player. A video still being converted says so. */
function VideoPage({
  video,
  active,
  width,
  height,
  clear,
}: {
  video: PostPhoto;
  active: boolean;
  width: number;
  height: number;
  clear: { top: number; bottom: number };
}) {
  const { t } = useTranslation();
  const box = { width, height: height - clear.top - clear.bottom };
  return (
    <View style={{ width, height, paddingTop: clear.top }}>
      {active && video.ready !== false ? (
        <Player url={videoUrl(video) as string} {...box} />
      ) : (
        <Image source={photoUrl(video, true)} style={box} contentFit="contain" />
      )}
      {video.ready === false ? (
        <View style={styles.wait}>
          <AppText variant="caption" style={styles.countText}>
            {t('posts.videoProcessing')}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Plays as soon as it opens, sound on, with the system's controls. The video is fetched by the system player with the
 * app's session cookie: the iPhone's player shares the cookie store with the app; this has not been tried on Android.
 */
function Player({ url, width, height }: { url: string; width: number; height: number }) {
  const player = useVideoPlayer(url, (p) => p.play());
  return <VideoView player={player} style={{ width, height }} contentFit="contain" nativeControls />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BACKDROP },
  top: { position: 'absolute', left: Spacing.md, right: Spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { backgroundColor: Block.ink, borderRadius: Radius.sm, paddingHorizontal: 10, paddingVertical: 5 },
  countText: { color: '#FFFFFF' },
  wait: {
    position: 'absolute',
    alignSelf: 'center',
    top: '48%',
    backgroundColor: Block.ink,
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
});
