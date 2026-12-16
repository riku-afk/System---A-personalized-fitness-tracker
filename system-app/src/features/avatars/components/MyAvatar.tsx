import { Avatar, type AvatarProps } from '@/features/avatars/components/Avatar';
import { useAvatarId } from '@/store/avatar';
import { useAuthStore } from '@/store/auth';

/** The signed-in user's own profile picture. */
export function MyAvatar(props: Omit<AvatarProps, 'id'>) {
  const uid = useAuthStore((s) => s.user?.uid);
  return <Avatar id={useAvatarId(uid)} {...props} />;
}
