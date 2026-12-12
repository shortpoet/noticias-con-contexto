CREATE TABLE accounts (
  id TEXT PRIMARY KEY NOT NULL,
  credential TEXT NOT NULL UNIQUE,
  passkey BLOB NOT NULL,
  counter INTEGER NOT NULL,
  publicKey TEXT,
  fingerprint TEXT,
  encryptionId TEXT,
  CHECK ((publicKey IS NULL) = (fingerprint IS NULL) AND (publicKey IS NULL) = (encryptionId IS NULL))
) STRICT;

CREATE TABLE challenges (
  digest TEXT PRIMARY KEY NOT NULL,
  ceremony TEXT NOT NULL CHECK (ceremony IN ('register','login')),
  challenge TEXT NOT NULL,
  userId TEXT,
  expires INTEGER NOT NULL
) STRICT;
CREATE INDEX challenge_expiry ON challenges(expires);

CREATE TABLE sessions (
  digest TEXT PRIMARY KEY NOT NULL,
  userId TEXT NOT NULL REFERENCES accounts(id),
  expires INTEGER NOT NULL
) STRICT;
CREATE INDEX session_expiry ON sessions(expires);

CREATE TABLE households (
  id TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0
) STRICT;

CREATE TABLE memberships (
  groupId TEXT NOT NULL REFERENCES households(id),
  userId TEXT NOT NULL REFERENCES accounts(id),
  role TEXT NOT NULL CHECK (role IN ('owner','editor','reader')),
  PRIMARY KEY(groupId,userId)
) STRICT;
CREATE INDEX user_groups ON memberships(userId);

CREATE TABLE invitations (
  digest TEXT PRIMARY KEY NOT NULL,
  groupId TEXT NOT NULL REFERENCES households(id),
  role TEXT NOT NULL CHECK (role IN ('editor','reader')),
  expires INTEGER NOT NULL,
  redeemedBy TEXT REFERENCES accounts(id)
) STRICT;
CREATE INDEX group_invitations ON invitations(groupId);

CREATE INDEX invitation_expiry ON invitations(expires);

CREATE TRIGGER consume_invitation AFTER UPDATE OF redeemedBy ON invitations BEGIN
  INSERT INTO memberships(groupId,userId,role) VALUES (NEW.groupId,NEW.redeemedBy,NEW.role);
  DELETE FROM invitations WHERE digest=NEW.digest;
END;

CREATE TABLE collections (
  groupId TEXT NOT NULL REFERENCES households(id),
  id TEXT NOT NULL,
  version INTEGER NOT NULL CHECK(version > 0),
  senderId TEXT NOT NULL REFERENCES accounts(id),
  ciphertext TEXT NOT NULL,
  PRIMARY KEY(groupId,id)
) STRICT;

CREATE TRIGGER member_joined AFTER INSERT ON memberships BEGIN
  UPDATE households SET revision = revision + 1 WHERE id = NEW.groupId;
END;

CREATE TRIGGER member_left AFTER DELETE ON memberships BEGIN
  UPDATE households SET revision = revision + 1 WHERE id = OLD.groupId;
  DELETE FROM invitations WHERE groupId = OLD.groupId;
END;

CREATE TRIGGER role_changed AFTER UPDATE OF role ON memberships WHEN NEW.role <> OLD.role BEGIN
  UPDATE households SET revision = revision + 1 WHERE id = OLD.groupId;
  DELETE FROM invitations WHERE groupId = OLD.groupId AND OLD.role = 'owner';
END;

CREATE TRIGGER key_changed AFTER UPDATE OF publicKey ON accounts WHEN NEW.publicKey IS NOT OLD.publicKey BEGIN
  UPDATE households SET revision = revision + 1
    WHERE id IN (SELECT groupId FROM memberships WHERE userId = NEW.id);
END;
