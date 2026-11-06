// 운영진 비밀번호 → bcrypt 해시 → base64. 출력값을 ADMIN_PASSWORD_HASH_B64에 넣는다.
// 사용: npm run hash-password -- "비밀번호"
import bcrypt from "bcryptjs";

const password = process.argv[2];
if (!password || password.length < 8) {
  console.error("8자 이상 비밀번호를 인자로 주세요: npm run hash-password -- \"비밀번호\"");
  process.exit(1);
}
const hash = bcrypt.hashSync(password, 12);
console.log(Buffer.from(hash, "utf8").toString("base64"));
