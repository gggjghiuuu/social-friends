import { useEffect, useState } from "react";
import "./Styles/Home.css";
import { supabase } from "../supabase";
export default function Home() {
  const [posts, setPosts] = useState([]);

  useEffect(() => {
    async function loadData() {
      const { data } = await supabase.from("posts").select(`*,
        profiles:user_id(avatar_url, username)`);
      const formattedData = data.map((post) => ({
        id: post.id,
        username: post.profiles.username,
        avatar: post.profiles.avatar_url,
        content: post.content,
        timestamp: post.created_at,
        likes: post.likes_count || 0,
        comments: post.comments_count || 0,
        isLiked: false,
      }));
      setPosts(formattedData);
    }
    loadData();
  }, []);
  const handleLike = (postId) => {
    console.log("Лайк поста:", postId);
  };

  const handleRetweet = (postId) => {
    console.log("Ретвит поста:", postId);
  };

  const handleComment = (postId) => {
    console.log("Комментарий к посту:", postId);
  };

  return (
    <div className="twitterLayout">
      <div className="container">
        <div className="header">
          <h2>Домашняя</h2>
        </div>

        <div className="postsContainer">
          {posts.map((post) => (
            <div key={post.id} className="post">
              <div className="userInfo">
                <img
                  src={post.avatar}
                  alt={`Аватар ${post.username}`}
                  className="avatar"
                />
                <div className="userDetails">
                  <div className="userNames">
                    <span className="username">@{post.username}</span>
                    <span className="separator">·</span>
                    <span className="timestamp">{post.timestamp}</span>
                  </div>
                </div>
              </div>

              <p className="postContent">
                {<span className="hashtag">{post.content}</span>}
              </p>

              <div className="actions">
                <button
                  onClick={() => handleComment(post.id)}
                  className="actionButton commentButton">
                  <div className="iconContainer">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                      />
                    </svg>
                  </div>
                  <span className="actionCount">{post.comments}</span>
                </button>

                <button
                  onClick={() => handleLike(post.id)}
                  className={`actionButton likeButton ${
                    post.isLiked ? "active" : ""
                  }`}>
                  <div className="iconContainer">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill={post.isLiked ? "currentColor" : "none"}
                      stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                      />
                    </svg>
                  </div>
                  <span className="actionCount">{post.likes}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
