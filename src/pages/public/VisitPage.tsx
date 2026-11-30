import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { decodeShare, type SharePayload } from '@/lib/share';
import { PublicShell } from './PublicLayout';
import { HouseStage } from '@/features/house/HouseStage';
import { Button, EmptyState, Spinner } from '@/components/ui';
import { houseStats } from '@/engine/layout';

/** Public, read-only house preview from a share link. Contains no private data. */
export default function VisitPage() {
  const [data, setData] = useState<SharePayload | null | undefined>(undefined);
  useEffect(() => {
    const code = location.hash.slice(1);
    if (!code) return setData(null);
    decodeShare(code).then(setData);
  }, []);
  return (
    <PublicShell>
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-8">
        {data === undefined ? (
          <Spinner label="Opening the house" />
        ) : data === null ? (
          <EmptyState title="This house link doesn’t work" body="The link may be incomplete. Ask the owner to share it again." action={<Link to="/"><Button>Visit StudyLand</Button></Link>} />
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="text-3xl">{data.name ? `${data.name}’s StudyLand home` : 'A StudyLand home'}</h1>
                <p className="text-muted">
                  {houseStats(data.house).indoorTiles} tiles · {houseStats(data.house).furniture} cozy things — built one study session at a time. Read-only preview.
                </p>
              </div>
              <Link to="/onboarding">
                <Button>Build your own</Button>
              </Link>
            </div>
            <HouseStage house={data.house} avatar={data.avatar ? { cfg: data.avatar, pose: 'wave' } : null} companion={data.companion ? { kind: data.companion, mood: 'happy' } : null} className="h-[65vh]" />
          </>
        )}
      </div>
    </PublicShell>
  );
}
