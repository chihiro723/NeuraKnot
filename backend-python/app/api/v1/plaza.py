"""
広場（Plaza）API
司会による次の話し手の判断
"""
import logging

from fastapi import APIRouter, HTTPException

from app.core.exceptions import LLMAPIError
from app.models.request import PlazaNextTurnRequest
from app.models.response import PlazaNextTurnResponse
from app.services.plaza_moderator_service import PlazaModeratorService

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/turn/next", response_model=PlazaNextTurnResponse)
async def decide_next_turn(request: PlazaNextTurnRequest):
    """
    直前の発言までの流れから、次に話す人を1人決める

    Args:
        request: 直近の会話・オンラインのゲスト・直前の話し手

    Returns:
        PlazaNextTurnResponse: 次の話し手（エージェントID or "facilitator"）と進行メモ
    """
    logger.info(
        f"Plaza next turn request: plaza={request.plaza_id}, "
        f"guests={len(request.online_guests)}, history={len(request.conversation)}"
    )

    try:
        return await PlazaModeratorService().decide_next_turn(
            user_name=request.user_name,
            conversation=request.conversation,
            online_guests=request.online_guests,
            last_speaker_id=request.last_speaker_id,
            settings=request.settings,
        )
    except LLMAPIError as e:
        logger.error(f"Plaza director error: {e.details}")
        raise HTTPException(status_code=503, detail=e.message)
    except Exception as e:
        logger.error(f"Unexpected plaza director error: {e}")
        raise HTTPException(status_code=500, detail="次の話し手の判断中に予期しないエラーが発生しました")
