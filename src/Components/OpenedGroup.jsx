import { useState, useEffect, useRef } from "react";
import { supabase } from "../supabase";
import "./Styles/groups-css.css";
import "./Styles/Groups.css";
export default function OpenedGroup({ groupId }) {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState(null);
  const [userCache, setUserCache] = useState({});
  const messagesEndRef = useRef(null);

  // Получаем ID текущего пользователя
  useEffect(() => {
    async function getUser() {
      const { data } = await supabase.auth.getUser();
      setUserId(data?.user?.id);
    }
    getUser();
  }, []);

  // Загружаем данные группы
  useEffect(() => {
    if (!groupId) return;

    loadGroupData();

    // Подписка на новые сообщения в реальном времени
    const channel = supabase
      .channel(`group_${groupId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "groupMessages",
          filter: `groupId=eq.${groupId}`,
        },
        async (payload) => {
          // Добавляем новое сообщение с информацией о пользователе
          const messageWithUser = await enrichMessageWithUserData(payload.new);
          setMessages((prev) => [...prev, messageWithUser]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [groupId, userId]);

  // Прокрутка к последнему сообщению
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  async function loadGroupData() {
    if (!groupId) return;

    try {
      setLoading(true);

      // 1. Загружаем сообщения из таблицы groupMessages
      const { data: messagesData, error: messagesError } = await supabase
        .from("groupMessages")
        .select("*")
        .eq("groupId", groupId)
        .order("created_at", { ascending: true });

      if (messagesError) {
        console.error("Error loading messages:", messagesError);
      } else {
        // Обогащаем сообщения данными о пользователях
        const enrichedMessages = await enrichMessagesWithUserData(
          messagesData || []
        );
        setMessages(enrichedMessages);
      }

      // 2. Загружаем участников группы из таблицы groupMembers
      // Используем memberId вместо userId
      const { data: membersData, error: membersError } = await supabase
        .from("groupMembers")
        .select("memberId, role") // Исправлено: memberId вместо userId
        .eq("groupId", groupId);

      if (membersError) {
        console.error("Error loading members:", membersError);
      } else if (membersData) {
        // Обогащаем участников данными о пользователях
        const enrichedMembers = await enrichMembersWithUserData(membersData);
        setMembers(enrichedMembers);
      }
    } catch (error) {
      console.error("Error in loadGroupData:", error);
    } finally {
      setLoading(false);
    }
  }

  // Функция для получения данных пользователей из profiles
  async function getUserData(userIds) {
    if (!userIds || userIds.length === 0) return {};

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, avatar_url")
        .in("id", userIds);

      if (error) {
        console.error("Error loading user data:", error);
        return {};
      }

      const userMap = {};
      if (data) {
        data.forEach((user) => {
          userMap[user.id] = {
            username: user.username || "Пользователь",
            avatar_url: user.avatar_url || null,
          };
        });
      }

      // Обновляем кэш
      setUserCache((prev) => ({ ...prev, ...userMap }));

      return userMap;
    } catch (error) {
      console.error("Error in getUserData:", error);
      return {};
    }
  }

  // Обогащаем сообщения данными о пользователях
  async function enrichMessagesWithUserData(messages) {
    if (!messages || messages.length === 0) return [];

    // Получаем уникальные ID пользователей ИЗ КОЛОНКИ senderId
    const userIds = [...new Set(messages.map((msg) => msg.senderId))];

    // Получаем данные пользователей
    const userData = await getUserData(userIds);

    // Объединяем сообщения с данными пользователей
    return messages.map((message) => ({
      ...message,
      userData: userData[message.senderId] || {
        username: "Аноним",
        avatar_url: null,
      },
    }));
  }

  // Обогащаем участников данными о пользователях
  async function enrichMembersWithUserData(members) {
    if (!members || members.length === 0) return [];

    // Получаем уникальные ID пользователей
    // Используем memberId вместо userId
    const userIds = members.map((member) => member.memberId);

    // Получаем данные пользователей
    const userData = await getUserData(userIds);

    // Объединяем участников с данными пользователей
    return members.map((member) => ({
      ...member,
      userData: userData[member.memberId] || {
        username: "Пользователь",
        avatar_url: null,
      },
    }));
  }

  // Обогащаем одно сообщение данными о пользователе
  async function enrichMessageWithUserData(message) {
    // Проверяем, есть ли пользователь в кэше
    if (userCache[message.senderId]) {
      return {
        ...message,
        userData: userCache[message.senderId],
      };
    }

    // Если нет в кэше, загружаем
    const userData = await getUserData([message.senderId]);

    return {
      ...message,
      userData: userData[message.senderId] || {
        username: "Аноним",
        avatar_url: null,
      },
    };
  }

  async function sendMessage() {
    if (!newMessage.trim()) return;
    if (!userId) {
      alert("Пожалуйста, авторизуйтесь для отправки сообщений");
      return;
    }

    try {
      const messageToSend = newMessage.trim();

      // Отправляем сообщение в таблицу groupMessages
      const { data, error } = await supabase
        .from("groupMessages")
        .insert({
          groupId: groupId,
          senderId: userId,
          content: messageToSend,
        })
        .select()
        .single();

      if (error) {
        console.error("Error sending message:", error);
        alert("Ошибка отправки сообщения: " + error.message);
        return;
      }

      // Очищаем поле ввода
      setNewMessage("");
    } catch (error) {
      console.error("Error in sendMessage:", error);
      alert("Ошибка: " + error.message);
    }
  }

  function scrollToBottom() {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  if (loading) {
    return (
      <div className="group-chat-loading">
        <div className="loading-spinner"></div>
        <p>Загрузка чата...</p>
      </div>
    );
  }

  return (
    <div className="opened-group-container">
      <div className="chat-wrapper">
        {/* Список участников */}
        <div className="members-sidebar">
          <h3 className="sidebar-title">Участники ({members.length})</h3>
          <div className="members-list">
            {members.map((member, index) => (
              <div key={`${member.memberId}-${index}`} className="member-item">
                <div className="member-avatar">
                  {member.userData?.avatar_url ? (
                    <img src={member.userData.avatar_url} alt="avatar" />
                  ) : (
                    <div className="avatar-placeholder">
                      {member.userData?.username?.[0]?.toUpperCase() || "U"}
                    </div>
                  )}
                </div>
                <div className="member-info">
                  <div className="member-name">
                    {member.userData?.username || "Пользователь"}
                    {member.memberId === userId && " (Вы)"}
                  </div>
                  <div className="member-role">{member.role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Чат */}
        <div className="chat-main">
          <div className="messages-container" id="messages-container">
            {messages.length === 0 ? (
              <div className="no-messages">
                <p>В этой группе пока нет сообщений</p>
                <p>Будьте первым, кто напишет!</p>
              </div>
            ) : (
              messages.map((message) => (
                <div
                  key={message.id}
                  className={`message ${
                    message.senderId === userId ? "my-message" : "other-message"
                  }`}>
                  <div className="message-header">
                    <span className="message-sender">
                      {message.userData?.username || "Аноним"}
                    </span>
                    <span className="message-time">
                      {new Date(message.created_at).toLocaleTimeString(
                        "ru-RU",
                        {
                          hour: "2-digit",
                          minute: "2-digit",
                        }
                      )}
                    </span>
                  </div>
                  <div className="message-content">{message.content}</div>
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Поле ввода сообщения */}
          <div className="message-input-container">
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyPress={(e) => e.key === "Enter" && sendMessage()}
              placeholder="Напишите сообщение..."
              className="message-input"
            />
            <button
              onClick={sendMessage}
              disabled={!newMessage.trim()}
              className="send-button">
              Отправить
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
