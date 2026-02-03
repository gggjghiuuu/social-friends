import { useEffect, useState } from "react";
import { supabase } from "../supabase";
import "./Styles/Friends.css";

export default function Friends() {
  const [meId, setMeId] = useState("");
  const [friends, setFriends] = useState([]);
  const [friendsProfile, setFriendsProfile] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sendingEmail, setSendingEmail] = useState(null);

  // получаем наш id
  useEffect(() => {
    async function loadData() {
      const { error, data } = await supabase.auth.getUser();
      if (error) {
        console.error("Ошибка при получении пользователя:", error);
        return;
      }
      setMeId(data?.user?.id ?? "");
    }
    loadData();
  }, []);

  useEffect(() => {
    if (!meId) return;

    async function loadFriends() {
      setLoading(true);

      const { data: friendships, error: friendshipsError } = await supabase
        .from("friendship")
        .select("id, requester_id, addressee_id, status")
        .or(`requester_id.eq.${meId}, addressee_id.eq.${meId}`)
        .eq("status", true);

      if (friendshipsError) {
        console.error("Ошибка при загрузке друзей:", friendshipsError);
        return;
      }

      setFriends(friendships || []);
      const friendIds =
        friendships?.map((f) =>
          f.requester_id === meId ? f.addressee_id : f.requester_id,
        ) || [];

      if (friendIds.length === 0) {
        setFriendsProfile([]);
        return;
      }

      const { data: friendsP, error: profilesError } = await supabase
        .from("profiles")
        .select("id, avatar_url, username, email")
        .in("id", friendIds);

      if (profilesError) {
        console.error("Ошибка при загрузке профилей:", profilesError);
        return;
      }

      setFriendsProfile(friendsP || []);

      setLoading(false);
    }

    loadFriends();
  }, [meId]);

  async function sendInviteEmail(friendEmail, friendName, friendId) {
    if (!friendEmail) {
      alert("У друга не указан email для отправки приглашения");
      return;
    }

    setSendingEmail(friendId);

    // Получаем свой профиль для отправки
    const { data: myProfile, error: profileError } = await supabase
      .from("profiles")
      .select("username, email")
      .eq("id", meId)
      .single();

    if (profileError) {
      console.error("Ошибка при получении профиля:", profileError);
      alert("Не удалось получить ваш профиль");
      return;
    }

    // Вызываем Edge Function
    const { error: emailError } = await supabase.functions.invoke(
      "send-invite-email",
      {
        body: {
          to: friendEmail,
          subject: "Приглашение в социальную сеть",
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
              <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 12px; padding: 30px; color: white; text-align: center;">
                <h1 style="margin: 0 0 20px 0; font-size: 28px;">Приглашение от друга!</h1>
                <p style="font-size: 18px; margin-bottom: 30px;">Тебя ждёт интересное общение</p>
              </div>
              
              <div style="background: #f8f9fa; border-radius: 12px; padding: 25px; margin: 20px 0;">
                <p style="font-size: 16px; color: #333; line-height: 1.6;">
                  Привет, <strong>${friendName || "друг"}</strong>! 👋
                </p>
                <p style="font-size: 16px; color: #333; line-height: 1.6;">
                  Твой друг <strong style="color: #667eea;">${myProfile.username || myProfile.email}</strong> 
                  приглашает тебя зайти в социальную сеть и проверить новые уведомления!
                </p>
              </div>

              <div style="text-align: center; margin: 30px 0;">
                <a href="https://ваш-сайт.com" 
                   style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                          color: white; padding: 16px 32px; text-decoration: none; border-radius: 25px; 
                          font-weight: bold; font-size: 16px; transition: all 0.3s;">
                  📱 Зайти в соцсеть
                </a>
              </div>

              <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666;">
                <p style="margin: 0;">Это автоматическое уведомление. Пожалуйста, не отвечайте на это письмо.</p>
                <p style="margin: 5px 0 0 0;">© ${new Date().getFullYear()} Ваша социальная сеть</p>
              </div>
            </div>
          `,
          text: `Привет, ${friendName || "друг"}! Твой друг ${myProfile.username || myProfile.email} приглашает тебя зайти в социальную сеть. Ссылка для входа: https://ваш-сайт.com`,
        },
      },
    );

    if (emailError) {
      console.error("Ошибка отправки письма:", emailError);
      alert("Не удалось отправить письмо. Попробуйте позже.");
      return;
    }

    alert(`✅ Приглашение отправлено на ${friendEmail}`);

    alert("Произошла ошибка при отправке письма");

    setSendingEmail(null);
  }

  async function deleteFriend(friend) {
    const confirmDelete = window.confirm(
      "Вы точно хотите удалить этого друга?",
    );
    if (!confirmDelete) return;

    const friendshipToDelete = friends.find(
      (f) =>
        (f.requester_id === meId && f.addressee_id === friend.id) ||
        (f.addressee_id === meId && f.requester_id === friend.id),
    );

    if (!friendshipToDelete) {
      console.error("Запись о дружбе не найдена");
      return;
    }

    const { error } = await supabase
      .from("friendship")
      .delete()
      .eq("id", friendshipToDelete.id);

    if (error) {
      console.error("Ошибка при удалении друга:", error);
      return;
    }

    const updatedFriends = friends.filter(
      (f) => f.id !== friendshipToDelete.id,
    );
    setFriends(updatedFriends);

    const updatedFriendsProfile = friendsProfile.filter(
      (f) => f.id !== friend.id,
    );
    setFriendsProfile(updatedFriendsProfile);
  }

  if (loading) {
    return (
      <div className="friends-container">
        <div className="friends-loading">Загрузка...</div>
      </div>
    );
  }

  return (
    <div className="friends-container">
      <div className="friends-header">
        <h1 className="friends-title">Список друзей</h1>
        <div className="friends-count">Количество друзей: {friends.length}</div>
      </div>

      {friendsProfile.length === 0 ? (
        <div className="friends-empty">У вас пока нет друзей</div>
      ) : (
        <ul className="friends-list">
          {friendsProfile.map((friend) => (
            <li key={friend.id} className="friend-item">
              <div className="avatar-container">
                {friend.avatar_url ? <img src={friend.avatar_url}></img> : "?"}
              </div>

              <div className="friend-info">
                <span className="friend-name">
                  {friend.username || friend.email}
                </span>
                {friend.username && friend.email !== friend.username && (
                  <span className="friend-email">{friend.email}</span>
                )}
              </div>

              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  className="invite-friend-btn"
                  onClick={() =>
                    sendInviteEmail(
                      friend.email,
                      friend.username || friend.email,
                      friend.id,
                    )
                  }
                  disabled={sendingEmail === friend.id || !friend.email}
                  title={
                    !friend.email
                      ? "У друга не указан email"
                      : "Отправить приглашение на почту"
                  }>
                  {sendingEmail === friend.id ? "Отправка..." : "📧 Пригласить"}
                </button>

                <button
                  className="delete-friend-btn"
                  onClick={() => deleteFriend(friend)}>
                  Удалить
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
