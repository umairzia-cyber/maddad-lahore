import { Alert, Linking } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";

export interface PickedImage {
  uri: string;
  name: string;
  type: "image/jpeg";
}

/**
 * Picks or captures an image and re-encodes via expo-image-manipulator to shrink data
 * usage on 3G/4G AND strip all EXIF/GPS metadata before uploading to the server.
 */
export async function pickAndCleanImage(source: "camera" | "library" = "library"): Promise<PickedImage | null> {
  if (source === "camera") {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Camera Permission", "Please enable camera permission in your phone settings.");
      return null;
    }
  } else {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Photos Permission", "Please enable photo library permission in your phone settings.");
      return null;
    }
  }

  const res =
    source === "camera"
      ? await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          quality: 0.85,
          exif: false,
        })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 0.85,
          exif: false,
        });

  if (res.canceled || !res.assets?.[0]?.uri) return null;

  const asset = res.assets[0];
  const actions: ImageManipulator.Action[] = [];
  if (asset.width && asset.width > 1400) {
    actions.push({ resize: { width: 1400 } });
  }
  const cleaned = await ImageManipulator.manipulateAsync(asset.uri, actions, {
    compress: 0.8,
    format: ImageManipulator.SaveFormat.JPEG,
  });

  return {
    uri: cleaned.uri,
    name: `photo_${Date.now()}.jpg`,
    type: "image/jpeg",
  };
}

export function appendFileToFormData(fd: FormData, field: string, img: PickedImage) {
  fd.append(field, {
    uri: img.uri,
    name: img.name,
    type: img.type,
  } as unknown as Blob);
}

export function openPhoneCall(phone: string) {
  const clean = phone.replace(/[^\d+]/g, "");
  if (clean) void Linking.openURL(`tel:${clean}`);
}

export function openWhatsApp(phone: string, text: string) {
  const digits = phone.replace(/\D/g, "");
  const waNum = digits.startsWith("0") ? `92${digits.slice(1)}` : digits;
  const url = `https://wa.me/${waNum}?text=${encodeURIComponent(text)}`;
  void Linking.openURL(url);
}

export function openGoogleMaps(address: string, lat?: number | null, lng?: number | null) {
  const query =
    lat != null && lng != null
      ? `${lat},${lng}`
      : encodeURIComponent(`${address}, Lahore, Pakistan`);
  void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`);
}
