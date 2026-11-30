import { useState } from 'react';
import { Save } from 'lucide-react';
import { AvatarEditor } from '@/features/avatar/AvatarEditor';
import { useGame } from '@/stores/game';
import { Button, Card, PageHeader, Pill } from '@/components/ui';
import { NavIcon } from '@/components/illustrations';
import { cloud } from '@/services/cloud';

export default function AvatarPage() {
  const avatar = useGame((s) => s.avatar);
  const setAvatar = useGame((s) => s.setAvatar);
  const [draft, setDraft] = useState(avatar);
  const [saved, setSaved] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(avatar);
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <PageHeader mascot={{ who: 'llama', prop: 'star' }}
        title="Avatar studio"
        subtitle="Hairstyles, outfits, colors and expressions are all free — your avatar sits at your desk while you study."
        art={<NavIcon name="avatar" size={40} />}
        actions={
          <>
            {dirty && <Pill tone="butter" className="self-center">Unsaved changes</Pill>}
            <Button
              onClick={() => {
                setAvatar(draft);
                const s = useGame.getState();
                useGame.setState({ wallet: { ...s.wallet, keys: { ...s.wallet.keys, 'avatar:customized': true } } });
                cloud.saveProfile({ avatar: draft });
                setSaved(true);
              }}
            >
              <Save size={18} /> Save avatar
            </Button>
          </>
        }
      />
      <Card className="p-4 md:p-6">
        <AvatarEditor
          value={draft}
          onChange={(a) => {
            setDraft(a);
            setSaved(false);
          }}
        />
      </Card>
      {saved && (
        <p className="self-center rounded-full bg-mint px-4 py-1.5 font-bold" role="status">
          Looking great! Your avatar is saved.
        </p>
      )}
    </div>
  );
}
