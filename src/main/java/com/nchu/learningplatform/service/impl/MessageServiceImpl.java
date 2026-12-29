package com.nchu.learningplatform.service.impl;

import com.nchu.learningplatform.entity.Message;
import com.nchu.learningplatform.mapper.MessageMapper;
import com.nchu.learningplatform.service.MessageService;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class MessageServiceImpl implements MessageService {

    private final MessageMapper messageMapper;

    @Override
    @Transactional
    public Message sendMessage(Long senderId, Long receiverId, String content) {
        if (senderId == null || receiverId == null || content == null || content.trim().isEmpty()) {
            throw new RuntimeException("请填写发送人和接收人。");
        }
        if (senderId.equals(receiverId)) {
            throw new RuntimeException("不能给自己发送消息。");
        }

        Message message = new Message();
        message.setSenderId(senderId);
        message.setReceiverId(receiverId);
        message.setContent(content.trim());
        message.setIsRead(false);

        messageMapper.insert(message);
        return message;
    }

    @Override
    @Transactional
    public List<Message> getConversation(Long userId1, Long userId2) {
        if (userId1 == null || userId2 == null) {
            throw new RuntimeException("请提供用户编号。");
        }
        List<Message> messages = messageMapper.findConversation(userId1, userId2);
        messageMapper.markAsRead(userId1, userId2);
        return messages;
    }

    @Override
    public List<Message> getConversations(Long userId) {
        if (userId == null) {
            throw new RuntimeException("请提供用户编号。");
        }
        return messageMapper.findConversationsByUserId(userId);
    }

    @Override
    public int getUnreadCount(Long userId) {
        if (userId == null) {
            return 0;
        }
        return messageMapper.countUnread(userId);
    }

    @Override
    @Transactional
    public void markAsRead(Long userId, Long senderId) {
        if (userId == null || senderId == null) {
            return;
        }
        messageMapper.markAsRead(userId, senderId);
    }

    @Override
    @Transactional
    public void markMessageAsRead(Long messageId, Long userId) {
        if (messageId == null || userId == null) {
            return;
        }
        // 直接标记为已读，数据库层面会验证receiver_id
        messageMapper.markMessageAsRead(messageId, userId);
    }
}
