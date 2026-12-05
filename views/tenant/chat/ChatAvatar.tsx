import React, { useEffect, useState } from 'react';

interface Props {
  name: string;
  avatarUrl?: string | null;
}

/** Round header avatar for the chat panels — the photo, or the counterpart's
 *  initials when there is none or the photo fails to load. */
const ChatAvatar: React.FC<Props> = ({ name, avatarUrl }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [avatarUrl]);

  return (
    <div className="w-9 h-9 rounded-full bg-[#2548AB]/10 text-[#2548AB] flex items-center justify-center text-[12px] font-bold flex-shrink-0 overflow-hidden">
      {avatarUrl && !failed ? (
        <img
          src={avatarUrl}
          alt={name}
          className="w-full h-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
      )}
    </div>
  );
};

export default ChatAvatar;
