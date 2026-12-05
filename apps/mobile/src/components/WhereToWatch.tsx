import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { theme } from '@/constants/theme';
import { tap } from '@/lib/feedback';

export interface WatchProvider {
  id: number;
  name: string;
  logoPath: string;
}

export interface WatchProviders {
  link: string | null;
  stream: WatchProvider[];
  rent: WatchProvider[];
  buy: WatchProvider[];
}

const TMDB_LOGO = 'https://image.tmdb.org/t/p/w92';
const LOGO_SIZE = 26;

/**
 * Streaming services for one podium film. Prefers subscriptions; falls back to
 * rent/buy so the user still knows where to find it.
 */
export function WhereToWatch({ providers }: { providers: WatchProviders | null | undefined }) {
  if (!providers) {
    return <Text style={styles.muted}>Couldn't load where to watch</Text>;
  }

  const [label, list] = providers.stream.length
    ? ['STREAM', providers.stream]
    : providers.rent.length
      ? ['RENT', providers.rent]
      : ['BUY', providers.buy];

  if (list.length === 0) {
    return <Text style={styles.muted}>Not on streaming here yet</Text>;
  }

  const open = () => {
    if (!providers.link) return;
    tap();
    void WebBrowser.openBrowserAsync(providers.link);
  };

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={open}
      disabled={!providers.link}
      hitSlop={8}
      accessibilityRole="link"
      accessibilityLabel={`${label.toLowerCase()} on ${list.map((p) => p.name).join(', ')}`}
    >
      <Text style={styles.label}>{label}</Text>
      <View style={styles.logos}>
        {list.map((provider) => (
          <Image
            key={provider.id}
            source={{ uri: `${TMDB_LOGO}${provider.logoPath}` }}
            style={styles.logo}
            accessibilityLabel={provider.name}
            cachePolicy="memory-disk"
          />
        ))}
      </View>
      {providers.link ? (
        <Ionicons name="open-outline" size={14} color={theme.colors.textSubtle} />
      ) : null}
    </TouchableOpacity>
  );
}

/** TMDB's terms require crediting JustWatch wherever its availability data is shown. */
export function JustWatchAttribution() {
  return <Text style={styles.attribution}>Where-to-watch data by JustWatch via TMDB</Text>;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  label: {
    fontFamily: theme.typography.fontFamily.mono,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: theme.colors.primary,
  },
  logos: {
    flexDirection: 'row',
    gap: 6,
  },
  logo: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  muted: {
    fontFamily: theme.typography.fontFamily.sans,
    fontSize: 12,
    color: theme.colors.textSubtle,
    marginTop: theme.spacing.sm,
  },
  attribution: {
    fontFamily: theme.typography.fontFamily.mono,
    fontSize: 10,
    color: theme.colors.textSubtle,
    textAlign: 'center',
    marginTop: theme.spacing.lg,
  },
});
