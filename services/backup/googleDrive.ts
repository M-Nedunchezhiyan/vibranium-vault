import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import * as FileSystem from 'expo-file-system/legacy';
import { settingsRepository } from '@/services/database';
import type { GoogleDriveFile } from '@/types';

WebBrowser.maybeCompleteAuthSession();

// Google OAuth configuration
const GOOGLE_CLIENT_ID = '__GOOGLE_CLIENT_ID__'; // Replace with your Google Cloud Console Client ID
const SCOPES = ['https://www.googleapis.com/auth/drive.file'];

const discovery = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
};

// Folder name for backups in Google Drive
const BACKUP_FOLDER_NAME = 'SecureVault Backups';

interface GoogleDriveTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

let cachedTokens: GoogleDriveTokens | null = null;

/**
 * Get the redirect URI for OAuth
 */
function getRedirectUri(): string {
  return AuthSession.makeRedirectUri({
    scheme: 'securevault',
    path: 'oauth/google',
  });
}

/**
 * Authenticate with Google and get access token
 */
export async function authenticateWithGoogle(): Promise<{ success: boolean; error?: string }> {
  try {
    const redirectUri = getRedirectUri();

    const request = new AuthSession.AuthRequest({
      clientId: GOOGLE_CLIENT_ID,
      scopes: SCOPES,
      redirectUri,
      responseType: AuthSession.ResponseType.Code,
      usePKCE: true,
    });

    const result = await request.promptAsync(discovery);

    if (result.type === 'success' && result.params.code) {
      // Exchange code for tokens
      const tokenResponse = await AuthSession.exchangeCodeAsync(
        {
          clientId: GOOGLE_CLIENT_ID,
          code: result.params.code,
          redirectUri,
          extraParams: {
            code_verifier: request.codeVerifier || '',
          },
        },
        discovery
      );

      cachedTokens = {
        accessToken: tokenResponse.accessToken,
        refreshToken: tokenResponse.refreshToken,
        expiresAt: Date.now() + (tokenResponse.expiresIn || 3600) * 1000,
      };

      // Save connection status
      await settingsRepository.set('googleDriveConnected', true);

      return { success: true };
    }

    return { success: false, error: 'Authentication cancelled or failed' };
  } catch (error) {
    console.error('Google authentication error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Authentication failed',
    };
  }
}

/**
 * Check if Google Drive is connected
 */
export async function isGoogleDriveConnected(): Promise<boolean> {
  const connected = await settingsRepository.get('googleDriveConnected', false);
  return connected && cachedTokens !== null && Date.now() < cachedTokens.expiresAt;
}

/**
 * Disconnect from Google Drive
 */
export async function disconnectGoogleDrive(): Promise<void> {
  if (cachedTokens?.accessToken) {
    try {
      await AuthSession.revokeAsync(
        { token: cachedTokens.accessToken },
        discovery
      );
    } catch (error) {
      console.error('Error revoking token:', error);
    }
  }

  cachedTokens = null;
  await settingsRepository.set('googleDriveConnected', false);
}

/**
 * Get or create the backup folder in Google Drive
 */
async function getOrCreateBackupFolder(): Promise<string> {
  if (!cachedTokens) {
    throw new Error('Not authenticated with Google Drive');
  }

  // Search for existing folder
  const searchResponse = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=name='${BACKUP_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    {
      headers: {
        Authorization: `Bearer ${cachedTokens.accessToken}`,
      },
    }
  );

  const searchData = await searchResponse.json();

  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  // Create new folder
  const createResponse = await fetch(
    'https://www.googleapis.com/drive/v3/files',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cachedTokens.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: BACKUP_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    }
  );

  const createData = await createResponse.json();
  return createData.id;
}

/**
 * Upload a backup file to Google Drive
 */
export async function uploadToGoogleDrive(
  filePath: string,
  fileName: string
): Promise<{ success: boolean; fileId?: string; error?: string }> {
  try {
    if (!cachedTokens) {
      return { success: false, error: 'Not authenticated with Google Drive' };
    }

    // Get or create backup folder
    const folderId = await getOrCreateBackupFolder();

    // Read file content
    const fileContent = await FileSystem.readAsStringAsync(filePath);

    // Create file metadata
    const metadata = {
      name: fileName,
      parents: [folderId],
      mimeType: 'application/json',
    };

    // Create multipart request
    const boundary = 'backup_boundary';
    const body = `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: application/json\r\n\r\n` +
      `${fileContent}\r\n` +
      `--${boundary}--`;

    const response = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cachedTokens.accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || 'Upload failed');
    }

    const data = await response.json();
    return { success: true, fileId: data.id };
  } catch (error) {
    console.error('Google Drive upload error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Upload failed',
    };
  }
}

/**
 * List backup files from Google Drive
 */
export async function listGoogleDriveBackups(): Promise<GoogleDriveFile[]> {
  try {
    if (!cachedTokens) {
      return [];
    }

    const folderId = await getOrCreateBackupFolder();

    const response = await fetch(
      `https://www.googleapis.com/drive/v3/files?q='${folderId}' in parents and trashed=false&fields=files(id,name,size,createdTime,modifiedTime)&orderBy=modifiedTime desc`,
      {
        headers: {
          Authorization: `Bearer ${cachedTokens.accessToken}`,
        },
      }
    );

    const data = await response.json();

    return (data.files || []).map((file: any) => ({
      id: file.id,
      name: file.name,
      size: parseInt(file.size || '0', 10),
      createdTime: file.createdTime,
      modifiedTime: file.modifiedTime,
    }));
  } catch (error) {
    console.error('Error listing Google Drive backups:', error);
    return [];
  }
}

/**
 * Download a backup file from Google Drive
 */
export async function downloadFromGoogleDrive(
  fileId: string,
  localFileName: string
): Promise<{ success: boolean; filePath?: string; error?: string }> {
  try {
    if (!cachedTokens) {
      return { success: false, error: 'Not authenticated with Google Drive' };
    }

    const response = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
      {
        headers: {
          Authorization: `Bearer ${cachedTokens.accessToken}`,
        },
      }
    );

    if (!response.ok) {
      throw new Error('Download failed');
    }

    const content = await response.text();
    const filePath = `${FileSystem.documentDirectory}${localFileName}`;

    await FileSystem.writeAsStringAsync(filePath, content);

    return { success: true, filePath };
  } catch (error) {
    console.error('Google Drive download error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Download failed',
    };
  }
}

/**
 * Delete a backup file from Google Drive
 */
export async function deleteFromGoogleDrive(fileId: string): Promise<boolean> {
  try {
    if (!cachedTokens) {
      return false;
    }

    const response = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${cachedTokens.accessToken}`,
        },
      }
    );

    return response.ok;
  } catch (error) {
    console.error('Error deleting from Google Drive:', error);
    return false;
  }
}
