import { registerPlugin } from '@capacitor/core';

export const GOOGLE_CLIENT_ID = '1076463098041-9e6ddc7oj2vcf44eu8jjsjf5upejuqv8.apps.googleusercontent.com';

export interface GoogleAuthUser {
  id?: string;
  email?: string;
  name?: string;
  givenName?: string;
  familyName?: string;
  photoUrl?: string;
  idToken?: string;
  serverAuthCode?: string;
  cancelled?: boolean;
}

export interface NativeGoogleAuthPlugin {
  signIn(options?: { serverClientId?: string }): Promise<GoogleAuthUser>;
  signOut(): Promise<{ success: boolean }>;
}

export const NativeGoogleAuth = registerPlugin<NativeGoogleAuthPlugin>('NativeGoogleAuth', {
  web: {
    async signIn() {
      throw new Error('Google Sign-In nativo solo está disponible en el APK de Android');
    },
    async signOut() {
      return { success: true };
    },
  },
});

